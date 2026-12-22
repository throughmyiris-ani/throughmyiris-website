"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { m } from "motion/react";
import { useLenis } from "lenis/react";
import { Play, X } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass/glass-button";

export type VideoCard = {
  name: string;
  meta: string;
  quote: string;
  poster: React.ReactNode;
  /** Either an uploaded file URL or an embeddable (YouTube/Vimeo) URL. */
  src: string;
  embed: boolean;
};

/** Grid of testimonial videos that play in a focused, full-screen modal. */
export function VideoTestimonials({ items }: { items: VideoCard[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
        {items.map((v, i) => (
          <li key={i}>
            {/* The whole card opens the video for a pointer; the glass play button is the control. */}
            <div
              onClick={() => setOpen(i)}
              className="group relative block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#111] text-left text-white"
            >
              <div className="absolute inset-0 transition-transform duration-[1.4s] ease-out group-hover:scale-[1.04]">{v.poster}</div>
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/20" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <GlassButton
                  type="button"
                  size="xl"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(i);
                  }}
                  aria-label={`Play testimonial from ${v.name}`}
                  className="w-16 !px-0 text-white"
                >
                  <Play fill="currentColor" strokeWidth={0} />
                </GlassButton>
              </div>
              <span className="pointer-events-none absolute inset-x-0 bottom-0 p-6">
                <span className="block font-display text-[26px] leading-tight">{v.name}</span>
                {v.meta && <span className="mt-1 block text-[13px] text-white/70">{v.meta}</span>}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {open !== null && <Player item={items[open]} onClose={() => setOpen(null)} />}
    </>
  );
}

function Player({ item, onClose }: { item: VideoCard; onClose: () => void }) {
  const lenis = useLenis();
  const closeRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.querySelector("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lenis?.start();
      document.documentElement.style.overflow = "";
      prev?.focus?.({ preventScroll: true });
    };
  }, [lenis, onClose]);

  return createPortal(
    <m.div
      role="dialog"
      aria-modal="true"
      aria-label={`Testimonial from ${item.name}`}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-3 md:p-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-lenis-prevent
    >
      <span ref={closeRef} className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))]">
        <GlassButton type="button" size="md" material="tinted" onClick={onClose} aria-label="Close video" className="w-10 !px-0 bg-white/15 text-white">
          <X strokeWidth={1.5} />
        </GlassButton>
      </span>
      <div className="w-full max-w-5xl">
        <div className="relative aspect-video w-full overflow-hidden rounded-[12px] bg-black">
          {item.embed ? (
            <iframe
              src={item.src}
              title={`Testimonial from ${item.name}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <video src={item.src} controls autoPlay playsInline className="absolute inset-0 h-full w-full object-contain" />
          )}
        </div>
        <p className="mt-4 text-center text-[14px] text-white/70">
          {item.name}
          {item.meta ? ` · ${item.meta}` : ""}
        </p>
      </div>
    </m.div>,
    document.body,
  );
}
