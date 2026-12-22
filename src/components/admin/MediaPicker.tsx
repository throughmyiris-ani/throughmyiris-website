"use client";

import { AdminButton } from "./glass";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Film, Upload, X } from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import type { Accept } from "@/lib/schema";
import { mediaUrl } from "@/lib/schema";
import type { MediaRef } from "@/lib/types";
import { loadGallery, loadMedia } from "@/app/admin/actions";
import { ACCEPT_IMAGES, ACCEPT_VIDEOS, uploadMany } from "./upload";

type Item = { id: string; w: number; h: number; mime: string; name: string };

export function Thumb({ item, className = "", sizes = "200px" }: { item: { id: string; mime: string }; className?: string; sizes?: string }) {
  if (item.mime.startsWith("video/")) {
    return (
      <div className={`relative h-full w-full bg-black ${className}`}>
        <video src={`${mediaUrl(item.id)}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        <Film className="absolute bottom-1.5 left-1.5 h-4 w-4 text-white drop-shadow" aria-hidden />
      </div>
    );
  }
  return <Image src={mediaUrl(item.id)} alt="" fill sizes={sizes} quality={60} className={`object-cover ${className}`} />;
}

const matches = (accept: Accept, mime: string) =>
  accept === "any" ? true : accept === "image" ? mime.startsWith("image/") : mime.startsWith("video/");

type Props = {
  accept: Accept;
  multiple?: boolean;
  onSelect: (refs: MediaRef[]) => void;
  onClose: () => void;
};

export function MediaPicker({ accept, multiple = false, onSelect, onClose }: Props) {
  const [tab, setTab] = useState<"library" | "gallery">("library");
  const [library, setLibrary] = useState<Item[] | null>(null);
  const [gallery, setGallery] = useState<Item[] | null>(null);
  const [selected, setSelected] = useState<Item[]>([]);
  const [uploading, setUploading] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const [m, g] = await Promise.all([loadMedia(), loadGallery()]);
    if (m.ok) setLibrary(m.data.map((f) => ({ id: f.id, w: f.w, h: f.h, mime: f.mime, name: f.name })));
    else toast.error(m.error);
    if (g.ok) setGallery(g.data.items.map((f) => ({ id: f.id, w: f.w, h: f.h, mime: f.mime, name: f.name })));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount; state is set after await
    refresh();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [refresh, onClose]);

  const toggle = (item: Item) => {
    if (!multiple) {
      onSelect([{ id: item.id, w: item.w, h: item.h, mime: item.mime }]);
      return;
    }
    setSelected((s) => (s.some((x) => x.id === item.id) ? s.filter((x) => x.id !== item.id) : [...s, item]));
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    setUploading(0);
    const progress = new Array(list.length).fill(0);
    const results = await uploadMany(list, {
      target: "media",
      onFileProgress: (i, p) => {
        progress[i] = p;
        setUploading(progress.reduce((a, b) => a + b, 0) / list.length);
      },
    });
    setUploading(null);
    const ok = results.filter((r): r is Exclude<typeof r, Error> => !(r instanceof Error));
    results.filter((r) => r instanceof Error).forEach((e) => toast.error((e as Error).message));
    if (ok.length) toast.success(`Uploaded ${ok.length} file${ok.length > 1 ? "s" : ""}`);
    await refresh();
    setTab("library");
    if (!multiple && ok.length === 1 && matches(accept, ok[0].mime)) {
      onSelect([{ id: ok[0].id, w: ok[0].w, h: ok[0].h, mime: ok[0].mime }]);
    } else if (multiple) {
      setSelected((s) => [...s, ...ok.filter((f) => matches(accept, f.mime))]);
    }
  };

  const items = (tab === "library" ? library : gallery)?.filter((i) => matches(accept, i.mime));
  const acceptAttr = accept === "image" ? ACCEPT_IMAGES : accept === "video" ? ACCEPT_VIDEOS : `${ACCEPT_IMAGES},${ACCEPT_VIDEOS}`;

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Choose media" className="flex max-h-[92svh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[22px] bg-white sm:rounded-[22px]">
        <div className="flex items-center justify-between gap-3 border-b border-black/5 px-5 py-4">
          <GlassTabs
            aria-label="Source"
            value={tab}
            onValueChange={(v) => v && setTab(v as typeof tab)}
            options={[
              { value: "library", label: "Media library" },
              { value: "gallery", label: "Gallery" },
            ]}
          />
          <div className="flex items-center gap-2">
            <AdminButton onClick={() => fileRef.current?.click()} variant="secondary" disabled={uploading !== null}>
              <Upload className="h-4 w-4" />
              {uploading !== null ? `${Math.round(uploading * 100)}%` : "Upload"}
            </AdminButton>
            <input ref={fileRef} type="file" accept={acceptAttr} multiple hidden onChange={(e) => onFiles(e.target.files)} />
            <AdminButton variant="plain" onClick={onClose} aria-label="Close" className="w-10 !px-0">
              <X />
            </AdminButton>
          </div>
        </div>

        <div
          className="min-h-[300px] flex-1 overflow-y-auto p-5"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFiles(e.dataTransfer.files);
          }}
        >
          {!items ? (
            <div className="grid h-60 place-items-center">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
            </div>
          ) : items.length === 0 ? (
            <div className="grid h-60 place-items-center text-center text-[14px] text-[#6e6e73]">
              <p>
                Nothing here yet.
                <br />
                Upload or drag files in.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {items.map((item) => {
                const isSel = selected.some((s) => s.id === item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggle(item)}
                      className={`relative block aspect-square w-full overflow-hidden rounded-xl ring-offset-2 transition ${isSel ? "ring-2 ring-black" : "hover:opacity-85"}`}
                      title={item.name}
                    >
                      <Thumb item={item} />
                      {isSel && (
                        <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {multiple && (
          <div className="flex items-center justify-between gap-3 border-t border-black/5 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <span className="text-[13px] text-[#6e6e73]">{selected.length} selected</span>
            <AdminButton
              variant="primary"
              disabled={!selected.length}
              onClick={() => onSelect(selected.map((s) => ({ id: s.id, w: s.w, h: s.h, mime: s.mime })))}
            >
              Add {selected.length || ""}
            </AdminButton>
          </div>
        )}
      </div>
    </div>
  );
}
