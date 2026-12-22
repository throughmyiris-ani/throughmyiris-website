import type { MediaFile } from "@/lib/types";

const CHUNK = 4 * 1024 * 1024; // multiple of 256 KiB (Drive requirement), under serverless body limits
const MAX_EDGE = 3200; // long edge for "optimised" photos — plenty for 4K/retina
export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp,image/avif,image/gif";
export const ACCEPT_VIDEOS = "video/mp4,video/webm,video/quicktime";

export type UploadOptions = {
  target: string; // "media" | "gallery" | <categoryId>
  optimize?: boolean;
  caption?: string;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

/** Resolve a file's MIME type (Windows sometimes leaves it empty). */
function mimeOf(file: File) {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return (
    { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", gif: "image/gif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" } as Record<string, string>
  )[ext ?? ""] ?? "";
}

async function imageSize(file: Blob): Promise<{ w: number; h: number; bitmap?: ImageBitmap }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { w: bitmap.width, h: bitmap.height, bitmap };
  } catch {
    return { w: 0, h: 0 };
  }
}

function videoSize(file: Blob): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => {
      resolve({ w: v.videoWidth, h: v.videoHeight });
      URL.revokeObjectURL(url);
    };
    v.onerror = () => {
      resolve({ w: 0, h: 0 });
      URL.revokeObjectURL(url);
    };
    v.src = url;
  });
}

/**
 * Downscale big JPEG/WebP photos in the browser before upload: much faster
 * uploads and pages, and it strips EXIF (including GPS location).
 */
async function optimise(file: File, mime: string, bitmap: ImageBitmap): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 2.5 * 1024 * 1024) return { blob: file, w: bitmap.width, h: bitmap.height };
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  const type = mime === "image/webp" ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.9));
  return blob && blob.size < file.size ? { blob, w, h } : { blob: file, w: bitmap.width, h: bitmap.height };
}

export async function uploadFile(file: File, opts: UploadOptions): Promise<MediaFile> {
  const mime = mimeOf(file);
  if (!mime) throw new Error(`${file.name}: unsupported file type`);
  let blob: Blob = file;
  let w = 0;
  let h = 0;
  if (mime.startsWith("image/")) {
    const size = await imageSize(file);
    w = size.w;
    h = size.h;
    if (opts.optimize !== false && size.bitmap && (mime === "image/jpeg" || mime === "image/webp")) {
      const out = await optimise(file, mime, size.bitmap);
      blob = out.blob;
      w = out.w;
      h = out.h;
    }
    size.bitmap?.close();
  } else if (mime.startsWith("video/")) {
    ({ w, h } = await videoSize(file));
  }

  const name = blob === file ? file.name : file.name.replace(/\.\w+$/, "") + (blob.type === "image/webp" ? ".webp" : ".jpg");
  const init = await fetch("/api/admin/upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mime: blob.type || mime, size: blob.size, target: opts.target, w, h, caption: opts.caption }),
    signal: opts.signal,
  });
  const initJson = await init.json().catch(() => ({}));
  if (!init.ok) throw new Error(initJson.error || `Upload failed (${init.status})`);
  const token: string = initJson.token;

  for (let start = 0; start < blob.size; start += CHUNK) {
    const part = blob.slice(start, Math.min(blob.size, start + CHUNK));
    let attempt = 0;
    for (;;) {
      const res = await fetch(`/api/admin/upload?${new URLSearchParams({ token, start: String(start) })}`, {
        method: "PUT",
        body: part,
        signal: opts.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        opts.onProgress?.(Math.min(1, (start + part.size) / blob.size));
        if (json.done) return json.file as MediaFile;
        break;
      }
      if (++attempt >= 3 || res.status < 500) throw new Error(json.error || `Upload failed (${res.status})`);
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  throw new Error("Upload did not complete");
}

/** Run uploads with limited parallelism. */
export async function uploadMany(
  files: File[],
  opts: Omit<UploadOptions, "onProgress"> & { onFileProgress?: (index: number, fraction: number) => void },
  concurrency = 3,
) {
  const results: (MediaFile | Error)[] = new Array(files.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, files.length) }, async () => {
      while (next < files.length) {
        const i = next++;
        try {
          results[i] = await uploadFile(files[i], { ...opts, onProgress: (p) => opts.onFileProgress?.(i, p) });
        } catch (e) {
          results[i] = e instanceof Error ? e : new Error(String(e));
        }
      }
    }),
  );
  return results;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
