"use client";

import { AdminButton, confirmAction } from "./glass";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Trash2, Upload } from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import type { MediaFile } from "@/lib/types";
import { mediaUrl } from "@/lib/schema";
import { loadMedia, removeFiles } from "@/app/admin/actions";
import { Thumb } from "./MediaPicker";
import { ACCEPT_IMAGES, ACCEPT_VIDEOS, formatBytes, uploadMany } from "./upload";

export function MediaLibrary({ usedIds }: { usedIds: Set<string> }) {
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const res = await loadMedia();
    if (res.ok) setFiles(res.data);
    else toast.error(res.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount; state is set after await
    refresh();
  }, [refresh]);

  const onFiles = async (list: FileList | null) => {
    const arr = Array.from(list ?? []);
    if (!arr.length) return;
    const prog = new Array(arr.length).fill(0);
    setProgress(0);
    const results = await uploadMany(arr, {
      target: "media",
      onFileProgress: (i, p) => {
        prog[i] = p;
        setProgress(prog.reduce((a, b) => a + b, 0) / arr.length);
      },
    });
    setProgress(null);
    results.filter((r) => r instanceof Error).forEach((e) => toast.error((e as Error).message));
    const ok = results.filter((r) => !(r instanceof Error)).length;
    if (ok) toast.success(`Uploaded ${ok} file${ok > 1 ? "s" : ""}`);
    refresh();
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFiles(e.dataTransfer.files);
      }}
    >
      <div className="admin-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] text-[#6e6e73]">Images and videos used around the site — hero slides, portraits, testimonial videos. Drag files here to upload.</p>
        <AdminButton variant="primary" onClick={() => fileRef.current?.click()} disabled={progress !== null}>
          <Upload className="h-4 w-4" /> {progress !== null ? `Uploading ${Math.round(progress * 100)}%` : "Upload"}
        </AdminButton>
        <input ref={fileRef} type="file" multiple hidden accept={`${ACCEPT_IMAGES},${ACCEPT_VIDEOS}`} onChange={(e) => onFiles(e.target.files)} />
      </div>
      {!files ? (
        <div className="grid h-72 place-items-center">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
        </div>
      ) : files.length === 0 ? (
        <div className="admin-card grid h-60 place-items-center text-[14px] text-[#6e6e73]">The library is empty.</div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {files.map((f) => {
            const used = usedIds.has(f.id);
            return (
              <li key={f.id} className="admin-card overflow-hidden">
                <div className="relative aspect-[4/3] bg-[#e5e5ea]">
                  <Thumb item={f} sizes="(min-width: 1280px) 20vw, (min-width: 640px) 33vw, 50vw" />
                  {used && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium">In use</span>}
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium" title={f.name}>
                      {f.name}
                    </p>
                    <p className="text-[12px] text-[#6e6e73]">
                      {f.w}×{f.h} · {formatBytes(f.size)}
                    </p>
                  </div>
                  <div className="flex shrink-0">
                    <button
                      type="button"
                      className="grid h-8 w-8 place-items-center rounded-full text-[#6e6e73] hover:bg-black/5 hover:text-black"
                      title="Copy link"
                      aria-label="Copy link"
                      onClick={() => {
                        navigator.clipboard.writeText(location.origin + mediaUrl(f.id));
                        toast.success("Link copied");
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="grid h-8 w-8 place-items-center rounded-full text-[#6e6e73] hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                      aria-label="Delete"
                      onClick={async () => {
                        const ok = await confirmAction(
                          used
                            ? { title: "This file is used on the website.", message: "Deleting it leaves an empty space where it is shown.", action: "Delete Anyway" }
                            : { title: "Delete this file?", message: "It goes to Google Drive's trash for 30 days.", action: "Delete" },
                        );
                        if (!ok) return;
                        const res = await removeFiles([f.id]);
                        if (res.ok) toast.success("Deleted");
                        else toast.error(res.error);
                        refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
