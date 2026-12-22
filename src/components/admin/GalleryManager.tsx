"use client";

import { AdminButton, confirmAction, promptText } from "./glass";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { Checkbox } from "@/components/liquid-glass/controls/Checkbox";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, FolderPlus, Pencil, Star, Trash2, Upload, X } from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import type { GalleryCategory, GalleryItem } from "@/lib/types";
import { addCategory, editCategory, loadGallery, publishGallery, removeCategory, removeFiles, updateItems } from "@/app/admin/actions";
import { Thumb } from "./MediaPicker";
import { ACCEPT_IMAGES, ACCEPT_VIDEOS, uploadMany } from "./upload";

type Queue = { name: string; progress: number; error?: string }[];

export function GalleryManager({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [current, setCurrent] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [queue, setQueue] = useState<Queue>([]);
  const [optimize, setOptimize] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const res = await loadGallery();
    if (!res.ok) return toast.error(res.error);
    setItems(res.data.items);
    setCategories(res.data.categories);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount; state is set after await
    refresh();
  }, [refresh]);

  const visible = useMemo(() => (items ?? []).filter((i) => current === "all" || i.categoryId === current), [items, current]);
  const uploadTarget = current === "all" ? categories[0]?.id ?? "gallery" : current;
  const targetName = current === "all" ? categories[0]?.name ?? "Gallery" : categories.find((c) => c.id === current)?.name;

  const run = async (p: Promise<{ ok: boolean; error?: string }>, success?: string) => {
    const res = await p;
    if (!res.ok) toast.error(res.error);
    else if (success) toast.success(success);
    await refresh();
    onChanged?.();
    return res.ok;
  };

  const onFiles = async (fileList: FileList | File[] | null) => {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    setQueue(files.map((f) => ({ name: f.name, progress: 0 })));
    const results = await uploadMany(
      files,
      {
        target: uploadTarget,
        optimize,
        onFileProgress: (i, p) => setQueue((q) => q.map((x, j) => (j === i ? { ...x, progress: p } : x))),
      },
      3,
    );
    const failed = results.filter((r) => r instanceof Error) as Error[];
    setQueue((q) => q.map((x, i) => (results[i] instanceof Error ? { ...x, error: (results[i] as Error).message } : { ...x, progress: 1 })));
    await publishGallery();
    await refresh();
    onChanged?.();
    const ok = files.length - failed.length;
    if (ok) toast.success(`Added ${ok} to ${targetName}`);
    failed.forEach((e) => toast.error(e.message));
    setTimeout(() => setQueue((q) => q.filter((x) => x.error)), 2500);
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const ids = [...selected];

  return (
    <div
      className="relative"
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes("Files")) setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onFiles(e.dataTransfer.files);
      }}
    >
      {/* Categories */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar pointer-events-none -mx-8 -my-8 max-w-[calc(100%+4rem)] overflow-x-auto px-8 py-8 [&>*]:pointer-events-auto">
          <GlassTabs
            aria-label="Category"
            value={current}
            onValueChange={(id) => {
              if (!id) return;
              setCurrent(String(id));
              setSelected(new Set());
            }}
            options={[{ id: "all", name: "All", count: items?.length ?? 0 }, ...categories].map((c) => ({
              value: c.id,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  {c.name}
                  <span className="text-[#6e6e73]">{c.count}</span>
                </span>
              ),
              "aria-label": c.name,
            }))}
          />
        </div>
        <AdminButton
          variant="secondary" size="sm"
          onClick={async () => {
            const name = await promptText({ title: "New Category", label: "Name (e.g. Weddings)", action: "Create" });
            if (name?.trim()) {
              const res = await addCategory(name);
              if (res.ok) setCurrent(res.data.id);
              await run(Promise.resolve(res), `Created “${name.trim()}”`);
            }
          }}
        >
          <FolderPlus className="h-4 w-4" /> New category
        </AdminButton>
        {current !== "all" && (
          <>
            <AdminButton
              variant="secondary" size="sm"
              onClick={async () => {
                const c = categories.find((x) => x.id === current);
                const name = await promptText({ title: "Rename Category", label: "Name", value: c?.name, action: "Rename" });
                if (name?.trim() && name !== c?.name) await run(editCategory(current, name), "Renamed");
              }}
            >
              <Pencil className="h-4 w-4" /> Rename
            </AdminButton>
            <AdminButton
              variant="danger" size="sm"
              onClick={async () => {
                const c = categories.find((x) => x.id === current);
                if (await confirmAction({ title: `Delete “${c?.name}” and its ${c?.count ?? 0} photos?`, message: "They go to Google Drive's trash for 30 days.", action: "Delete Category" })) {
                  if (await run(removeCategory(current), "Category deleted")) setCurrent("all");
                }
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete category
            </AdminButton>
          </>
        )}
      </div>

      {/* Toolbar */}
      <div className="admin-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        {selected.size > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[14px] font-medium">{selected.size} selected</span>
            <AdminButton variant="secondary" onClick={() => run(updateItems(ids, { featured: true }), "Featured on home page")}>
              <Star className="h-4 w-4" /> Feature
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => run(updateItems(ids, { featured: false }), "Unfeatured")}>
              Unfeature
            </AdminButton>
            <GlassSelect
              label={<span className="sr-only">Move to category</span>}
              placeholder="Move to…"
              value={null}
              onValueChange={async (id) => {
                if (id) {
                  await run(updateItems(ids, { categoryId: id }), "Moved");
                  setSelected(new Set());
                }
              }}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              className="w-44"
            />
            <AdminButton
              variant="danger"
              onClick={async () => {
                if (await confirmAction({ title: `Delete ${selected.size} ${selected.size === 1 ? "item" : "items"}?`, message: "They go to Google Drive's trash for 30 days.", action: "Delete" })) {
                  await run(removeFiles(ids), "Deleted");
                  setSelected(new Set());
                }
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </AdminButton>
            <AdminButton variant="plain" onClick={() => setSelected(new Set())}>
              Clear
            </AdminButton>
          </div>
        ) : (
          <p className="text-[14px] text-[#6e6e73]">
            Drop photos or videos anywhere here — they&apos;ll be added to <strong className="text-[#1d1d1f]">{targetName}</strong>.
          </p>
        )}
        <div className="flex items-center gap-3">
          <span title="Resize huge photos to 3200px and remove location data before uploading" className="text-[13px] text-[#6e6e73]">
            <Checkbox label="Optimise" size="sm" color="#1d1d1f" checked={optimize} onChange={setOptimize} />
          </span>
          <AdminButton variant="primary" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" /> Upload
          </AdminButton>
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            accept={`${ACCEPT_IMAGES},${ACCEPT_VIDEOS}`}
            onChange={(e) => {
              onFiles(e.target.files);
              e.target.value = "";
            }}
            data-testid="gallery-upload"
          />
        </div>
      </div>

      {queue.length > 0 && (
        <ul className="admin-card mb-5 space-y-2 p-4" aria-live="polite">
          {queue.map((q, i) => (
            <li key={i} className="flex items-center gap-3 text-[13px]">
              <span className="w-48 truncate sm:w-72">{q.name}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f0f0f2]">
                <span className={`block h-full rounded-full transition-[width] ${q.error ? "bg-red-500" : "bg-[#1d1d1f]"}`} style={{ width: `${Math.round((q.error ? 1 : q.progress) * 100)}%` }} />
              </span>
              <span className={`w-14 text-right tabular-nums ${q.error ? "text-red-600" : "text-[#6e6e73]"}`}>{q.error ? "Failed" : `${Math.round(q.progress * 100)}%`}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Grid */}
      {!items ? (
        <div className="grid h-72 place-items-center">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
        </div>
      ) : visible.length === 0 ? (
        <div className="admin-card grid h-72 place-items-center text-center text-[14px] text-[#6e6e73]">
          <div>
            <Upload className="mx-auto mb-3 h-7 w-7" />
            No photos here yet. Upload or drag some in.
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" data-testid="gallery-grid">
          {visible.map((item) => {
            const isSel = selected.has(item.id);
            return (
              <li key={item.id} className="group relative">
                <div className={`relative aspect-square overflow-hidden rounded-xl bg-[#e5e5ea] ring-offset-2 ${isSel ? "ring-2 ring-black" : ""}`}>
                  <button type="button" className="absolute inset-0" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`}>
                    <Thumb item={item} sizes="(min-width: 1280px) 16vw, (min-width: 640px) 33vw, 50vw" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    aria-label={isSel ? "Deselect" : "Select"}
                    className={`absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full border-2 transition ${
                      isSel ? "border-black bg-black text-white" : "border-white bg-black/20 text-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => run(updateItems([item.id], { featured: !item.featured }))}
                    aria-label={item.featured ? "Unfeature" : "Feature on home page"}
                    title={item.featured ? "Featured on home page" : "Feature on home page"}
                    className={`absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full transition ${
                      item.featured ? "bg-white text-black" : "bg-black/25 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    }`}
                  >
                    <Star className={`h-4 w-4 ${item.featured ? "fill-current" : ""}`} />
                  </button>
                </div>
                <p className="mt-1.5 truncate text-[12px] text-[#6e6e73]" title={item.caption || item.name}>
                  {item.caption || item.name}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[70] grid place-items-center bg-white/80 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-black px-12 py-10 text-center">
            <Upload className="mx-auto mb-3 h-8 w-8" />
            <p className="text-[17px] font-medium">Drop to add to {targetName}</p>
          </div>
        </div>
      )}

      {editing && (
        <ItemEditor
          item={editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            if (await run(updateItems([editing.id], patch), "Saved")) setEditing(null);
          }}
          onDelete={async () => {
            if (await confirmAction({ title: "Delete this item?", message: "It goes to Google Drive's trash for 30 days.", action: "Delete" })) {
              if (await run(removeFiles([editing.id]), "Deleted")) setEditing(null);
            }
          }}
        />
      )}
    </div>
  );
}

function ItemEditor({
  item,
  categories,
  onClose,
  onSave,
  onDelete,
}: {
  item: GalleryItem;
  categories: GalleryCategory[];
  onClose: () => void;
  onSave: (p: { caption: string; featured: boolean; categoryId?: string }) => void;
  onDelete: () => void;
}) {
  const [caption, setCaption] = useState(item.caption);
  const [featured, setFeatured] = useState(item.featured);
  const [categoryId, setCategoryId] = useState(item.categoryId);
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Edit photo" className="grid max-h-[92svh] w-full max-w-3xl overflow-hidden rounded-t-[22px] bg-white sm:grid-cols-2 sm:rounded-[22px]">
        <div className="relative aspect-square bg-[#111] sm:aspect-auto">
          <Thumb item={item} sizes="(min-width: 640px) 400px, 100vw" className="!object-contain" />
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-3">
            <p className="truncate text-[13px] text-[#6e6e73]">{item.name}</p>
            <AdminButton variant="plain" onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 w-10 shrink-0 !px-0">
              <X />
            </AdminButton>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Caption</span>
            <textarea className="admin-input" rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Shown in the full-screen viewer" />
          </label>
          <GlassSelect
            label={<span className="mb-1.5 block text-[13px] font-semibold">Category</span>}
            value={categoryId}
            onValueChange={(v) => v && setCategoryId(v)}
            options={[
              ...(categories.some((c) => c.id === item.categoryId) ? [] : [{ value: item.categoryId, label: "Uncategorised" }]),
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ]}
            className="w-full"
          />
          <Checkbox label="Feature on the home page reel" color="#1d1d1f" checked={featured} onChange={setFeatured} />
          <div className="mt-auto flex flex-wrap justify-between gap-2 pt-2">
            <AdminButton variant="danger" onClick={onDelete}>
              <Trash2 className="h-4 w-4" /> Delete
            </AdminButton>
            <AdminButton
              variant="primary"
              onClick={() => onSave({ caption, featured, categoryId: categoryId !== item.categoryId ? categoryId : undefined })}
            >
              Save
            </AdminButton>
          </div>
        </div>
      </div>
    </div>
  );
}
