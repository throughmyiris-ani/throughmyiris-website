"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { m } from "motion/react";
import { useLenis } from "lenis/react";
import type { GalleryItem } from "@/lib/types";
import { mediaUrl } from "@/lib/schema";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass/glass-button";

type Props = {
  items: GalleryItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  showCaptions: boolean;
  onNearEnd?: () => void;
};

/** Full-screen viewer: arrows / keyboard / swipe, neighbour preloading, focus trap. */
export function Lightbox({ items, index, onIndex, onClose, showCaptions, onNearEnd }: Props) {
  const lenis = useLenis();
  const closeRef = useRef<HTMLSpanElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const item = items[index];
  const count = items.length;

  const prev = () => onIndex((index - 1 + count) % count);
  const next = () => onIndex((index + 1) % count);

  useEffect(() => {
    if (index >= count - 4) onNearEnd?.();
  }, [index, count, onNearEnd]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.querySelector("button")?.focus();
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = "";
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [lenis]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex((index + 1) % count);
      else if (e.key === "ArrowLeft") onIndex((index - 1 + count) % count);
      else if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>("button, video");
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, count, onClose, onIndex]);

  if (!item) return null;
  const neighbours = [items[(index + 1) % count], items[(index - 1 + count) % count]].filter(
    (n) => n && n.id !== item.id && n.mime.startsWith("image/"),
  );

  return createPortal(
    <m.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className="fixed inset-0 z-[80] flex flex-col bg-[#0b0b0c] text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      data-lenis-prevent
      onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        if (!start.current) return;
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next : prev)();
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) onClose();
      }}
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-4 pt-[env(safe-area-inset-top)] text-[13px] text-white/60 md:px-6">
        <span aria-live="polite">
          {(index % Math.max(1, count)) + 1} / {count}
        </span>
        <span ref={closeRef} className="contents">
          <GlassButton type="button" size="md" material="tinted" onClick={onClose} aria-label="Close viewer" className="w-10 !px-0 bg-white/15 text-white">
            <X strokeWidth={1.5} />
          </GlassButton>
        </span>
      </div>

      <div className="relative min-h-0 flex-1 touch-pan-y select-none">
        <m.div
          key={item.id + index}
          className="absolute inset-0 px-2 md:px-20"
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="relative h-full w-full">
            {item.mime.startsWith("video/") ? (
              <video
                src={mediaUrl(item.id)}
                controls
                autoPlay
                playsInline
                className="absolute inset-0 h-full w-full object-contain"
              />
            ) : (
              <Image
                src={mediaUrl(item.id)}
                alt={item.caption || ""}
                fill
                sizes="100vw"
                quality={85}
                preload
                className="object-contain"
                draggable={false}
              />
            )}
          </div>
        </m.div>

        {/* Preload neighbours so next/prev feel instant. */}
        <div aria-hidden className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
          {neighbours.map((n) => (
            <Image key={n.id} src={mediaUrl(n.id)} alt="" width={n.w} height={n.h} sizes="100vw" quality={85} loading="eager" />
          ))}
        </div>

        {count > 1 && (
          <>
            <NavButton side="left" onClick={prev} label="Previous photo" />
            <NavButton side="right" onClick={next} label="Next photo" />
          </>
        )}
      </div>

      <div className="flex min-h-16 shrink-0 items-center justify-center px-6 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[14px] text-white/70">
        {showCaptions && (item.caption || item.category) ? (
          <p>
            {item.caption}
            {item.caption && item.category ? <span className="text-white/35"> · </span> : null}
            {item.category && <span className="text-white/45">{item.category}</span>}
          </p>
        ) : null}
      </div>
    </m.div>,
    document.body,
  );
}

function NavButton({ side, onClick, label }: { side: "left" | "right"; onClick: () => void; label: string }) {
  return (
    <div className={`absolute top-1/2 hidden -translate-y-1/2 md:block ${side === "left" ? "left-5" : "right-5"}`}>
      <GlassButton type="button" size="lg" onClick={onClick} aria-label={label} className="w-12 !px-0 text-white">
        {side === "left" ? <ChevronLeft strokeWidth={1.5} /> : <ChevronRight strokeWidth={1.5} />}
      </GlassButton>
    </div>
  );
}
