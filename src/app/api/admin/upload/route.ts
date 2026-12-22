import { SignJWT, jwtVerify } from "jose";
import { getSession } from "@/lib/auth";
import { IMAGE_TYPES, VIDEO_TYPES, resolveUploadTarget } from "@/lib/cms";
import { secretKey } from "@/lib/session";
import { getStore } from "@/lib/store";

/**
 * Chunked, resumable uploads (works on serverless hosts with small request
 * limits and for large videos):
 *   POST { name, mime, size, target, w, h, caption } -> { token }
 *   PUT  ?token=…&start=N   (raw bytes, ≤ 4 MiB per chunk) -> { done, file? }
 */
const MAX_SIZE = 2 * 1024 ** 3; // 2 GB
export const maxDuration = 60;

type Init = { name: string; mime: string; size: number; target: string; w?: number; h?: number; caption?: string };

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  if (!(await getSession())) return bad("Unauthorized", 401);
  let body: Init;
  try {
    body = (await request.json()) as Init;
  } catch {
    return bad("Invalid JSON");
  }
  const { name, mime, size, target } = body;
  if (typeof name !== "string" || !name.trim() || name.length > 200) return bad("Invalid file name");
  if (![...IMAGE_TYPES, ...VIDEO_TYPES].includes(mime)) return bad(`Unsupported file type: ${mime || "unknown"}`);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_SIZE) return bad("File is empty or too large (max 2 GB)");

  let parentId: string;
  try {
    parentId = await resolveUploadTarget(String(target));
  } catch {
    return bad("Unknown upload destination");
  }

  const appProperties: Record<string, string> = {};
  if (body.w && body.h) {
    appProperties.w = String(Math.round(body.w));
    appProperties.h = String(Math.round(body.h));
  }
  const session = await getStore().beginUpload({
    parentId,
    name: name.trim(),
    mimeType: mime,
    size,
    appProperties,
    description: typeof body.caption === "string" ? body.caption.slice(0, 500) : "",
  });
  const token = await new SignJWT({ s: session, size })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("6h")
    .sign(secretKey());
  return Response.json({ token });
}

export async function PUT(request: Request) {
  if (!(await getSession())) return bad("Unauthorized", 401);
  const url = new URL(request.url);
  const start = Number(url.searchParams.get("start"));
  let session: string;
  let size: number;
  try {
    const { payload } = await jwtVerify(url.searchParams.get("token") || "", secretKey());
    session = String(payload.s);
    size = Number(payload.size);
  } catch {
    return bad("Upload session expired — please try again", 410);
  }
  if (!Number.isInteger(start) || start < 0 || start >= size) return bad("Invalid chunk offset");

  const chunk = new Uint8Array(await request.arrayBuffer());
  if (chunk.byteLength === 0 || start + chunk.byteLength > size) return bad("Invalid chunk size");

  try {
    const result = await getStore().uploadChunk(session, chunk, start, size);
    if (!result.done || !result.file) return Response.json({ done: false });
    const f = result.file;
    return Response.json({
      done: true,
      file: { id: f.id, name: f.name, mime: f.mimeType, w: f.width, h: f.height, size: f.size, createdTime: f.createdTime },
    });
  } catch (e) {
    console.error("Upload chunk failed", e);
    return bad("Upload failed — please try again", 502);
  }
}
