"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryCategory, GalleryItem } from "@/lib/types";
import { mediaUrl } from "@/lib/schema";
import { Lightbox } from "./Lightbox";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";

type Keyed = GalleryItem & { key: string };

type Props = {
  initial: GalleryItem[];
  total: number;
  categories: GalleryCategory[];
  allLabel: string;
  pageSize: number;
  infinite: boolean;
  showCaptions: boolean;
};

const MAX_RENDERED = 1500;

/** The full photo list, downloaded once per visit (and again if that failed). */
let list: Promise<GalleryItem[]> | null = null;
function allPhotos() {
  list ??= fetch("/gallery.json")
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return res.json() as Promise<GalleryItem[]>;
    })
    .catch((e) => {
      list = null;
      throw e;
    });
  return list;
}

async function photoPage(category: string, offset: number, limit: number) {
  const all = await allPhotos();
  const matching = category === "all" ? all : all.filter((i) => i.categoryId === category);
  const items = matching.slice(offset, offset + limit);
  return { items, total: matching.length, nextOffset: offset + items.length };
}

/**
 * Justified-rows gallery (no cropping, no layout shift — each tile's flex-grow
 * is its aspect ratio) that keeps loading as you scroll and, when "infinite"
 * is on, flows back to the start of the collection so it never ends.
 */
export function InfiniteGallery({ initial, total: initialTotal, categories, allLabel, pageSize, infinite, showCaptions }: Props) {
  const [category, setCategory] = useState("all");
  const [items, setItems] = useState<Keyed[]>(() => initial.map((i) => ({ ...i, key: `0:${i.id}` })));
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(!infinite && initial.length >= initialTotal);
  const [open, setOpen] = useState<number | null>(null);
  const cursor = useRef({ offset: initial.length, cycle: 0 });
  const busy = useRef(false);
  const request = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (busy.current || done) return;
    if (total === 0) return setDone(true);
    let { offset, cycle } = cursor.current;
    if (offset >= total) {
      if (!infinite) return setDone(true);
      offset = 0;
      cycle += 1;
    }
    busy.current = true;
    setLoading(true);
    const req = ++request.current;
    try {
      const data = await photoPage(category, offset, pageSize);
      if (req !== request.current) return; // category changed meanwhile
      cursor.current = { offset: data.nextOffset, cycle };
      setTotal(data.total);
      setItems((prev) => {
        // Never render the same photo twice within one pass of the collection,
        // even if the Drive listing shifted between pages.
        const seen = new Set(prev.map((i) => i.key));
        const fresh = data.items
          .map((i) => ({ ...i, key: `${cycle}:${i.id}` }))
          .filter((i) => !seen.has(i.key) && seen.add(i.key));
        const next = [...prev, ...fresh];
        if (next.length >= MAX_RENDERED) setDone(true);
        return next;
      });
      if (!infinite && data.nextOffset >= data.total) setDone(true);
      if (data.items.length === 0 && offset === 0) setDone(true);
    } catch {
      // Network hiccup: allow another attempt on the next intersection.
    } finally {
      if (req === request.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, [category, done, infinite, pageSize, total]);

  // At the bottom the browser would hold on to the footer as photos are added above it, carrying the
  // visitor down with it and loading without end. Without scroll anchoring they stay where they are.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("overflow-anchor", "none");
    return () => {
      root.style.removeProperty("overflow-anchor");
    };
  }, []);

  // Keep loading while the sentinel is near the viewport.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || done) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), {
      rootMargin: "1400px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, done, items.length]);

  // Reveal tiles as they enter the viewport.
  useEffect(() => {
    const root = grid.current;
    if (!root) return;
    root.dataset.anim = "on";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.seen = "";
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    root.querySelectorAll("figure:not([data-seen])").forEach((f) => io.observe(f));
    return () => io.disconnect();
  }, [items]);

  const choose = async (id: string) => {
    if (id === category) return;
    // Claim the loader so the scroll sentinel (now in view, as the grid is
    // empty) cannot start a second, overlapping fetch for the same page.
    const req = ++request.current;
    busy.current = true;
    setCategory(id);
    setItems([]);
    setOpen(null);
    setDone(false);
    setLoading(true);
    cursor.current = { offset: 0, cycle: 0 };
    try {
      const data = await photoPage(id, 0, pageSize);
      if (req !== request.current) return; // another tab was chosen meanwhile
      cursor.current = { offset: data.nextOffset, cycle: 0 };
      setTotal(data.total);
      setItems(data.items.map((i) => ({ ...i, key: `0:${i.id}` })));
      setDone(data.total === 0 || (!infinite && data.nextOffset >= data.total));
    } catch {
      // Leave the loader free so scrolling retries.
    } finally {
      if (req === request.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  };

  const visibleCategories = categories.filter((c) => c.count > 0);

  // "/gallery?category=Weddings" (the home page's category cards) opens on that filter.
  useEffect(() => {
    const wanted = new URLSearchParams(location.search).get("category")?.trim().toLowerCase();
    const match = wanted && categories.find((c) => c.count > 0 && c.name.trim().toLowerCase() === wanted);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the URL after hydration
    if (match) choose(match.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return (
    <>
      {visibleCategories.length > 0 && (
        <div className="gallery-filters sticky z-30 -mx-[var(--gutter)] mb-8 px-[var(--gutter)] py-3 glass md:mb-10">
          {/* Room around the tabs: the moving lens lifts out of the track with a soft shadow, and a scroller clips whatever spills out.
              The room lets clicks through to the photos under it; only the tabs take them. */}
          <div className="no-scrollbar pointer-events-none -mx-8 -my-8 overflow-x-auto px-8 py-8 [&>*]:pointer-events-auto">
            <GlassTabs
              aria-label="Filter by category"
              size="md"
              value={category}
              onValueChange={(id) => id && choose(String(id))}
              options={[{ id: "all", name: allLabel }, ...visibleCategories].map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
        </div>
      )}

      {items.length === 0 && !loading ? (
        <p className="py-32 text-center text-muted">New work is on its way. Please check back soon.</p>
      ) : (
        <div
          ref={grid}
          className="gallery-justified flex flex-wrap gap-[6px] md:gap-[10px]"
          aria-busy={loading}
        >
          {items.map((item, index) => {
            const ar = Math.min(3, Math.max(0.4, item.w / item.h));
            const isVideo = item.mime.startsWith("video/");
            return (
              <figure
                key={item.key}
                className="group relative overflow-hidden rounded-[4px] bg-surface"
                style={{ flexGrow: ar, flexBasis: `calc(var(--row-h) * ${ar.toFixed(4)})` }}
              >
                <div style={{ paddingBottom: `${(100 / ar).toFixed(3)}%` }} />
                <button
                  type="button"
                  onClick={() => setOpen(index)}
                  className="absolute inset-0 block h-full w-full cursor-zoom-in"
                  aria-label={item.caption || `Open photo ${index + 1}`}
                >
                  {isVideo ? (
                    <video
                      src={mediaUrl(item.id)}
                      muted
                      loop
                      autoPlay
                      playsInline
                      preload="metadata"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    <Image
                      src={mediaUrl(item.id)}
                      alt={item.caption || ""}
                      fill
                      quality={75}
                      loading={index < 12 ? "eager" : "lazy"}
                      fetchPriority={index < 4 ? "high" : undefined}
                      sizes={`(min-width: 1920px) ${Math.round(ar * 560)}px, (min-width: 1280px) ${Math.round(ar * 470)}px, (min-width: 768px) ${Math.round(ar * 340)}px, ${Math.min(100, Math.round(ar * 55))}vw`}
                      className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.03]"
                    />
                  )}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/10"
                  />
                </button>
              </figure>
            );
          })}
          {/* Keeps the final, partial row from stretching. */}
          <div aria-hidden style={{ flexGrow: 1e6, flexBasis: 0 }} />
        </div>
      )}

      <div ref={sentinel} className="flex h-24 items-center justify-center" aria-hidden>
        {loading && <span className="h-5 w-5 animate-spin rounded-full border-[1.5px] border-ink/15 border-t-ink" />}
      </div>

      {open !== null && items[open] && (
        <Lightbox
          items={items}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          showCaptions={showCaptions}
          onNearEnd={loadMore}
        />
      )}
    </>
  );
}
