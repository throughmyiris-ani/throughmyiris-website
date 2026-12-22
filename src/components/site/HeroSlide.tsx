"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GlassSlideToConfirm, type GlassSlideSize } from "@/components/liquid-glass/glass-slide-to-confirm";

/**
 * What each track size needs around its label, in px, from the kit's size table: the label
 * starts after the thumb (`lead`), is set at `font`, and keeps `end` clear before the round end.
 */
const FIT: Record<GlassSlideSize, { lead: number; font: number; end: number }> = {
  xl: { lead: 104, font: 20, end: 24 },
  lg: { lead: 64, font: 15, end: 20 },
  md: { lead: 56, font: 14, end: 18 },
  sm: { lead: 48, font: 13, end: 14 },
};

/**
 * The hero's main action: a liquid glass "slide to open" track. Sliding the glass thumb to the
 * end (or End / held Space on the keyboard) opens `href`, the gallery by default.
 *
 * The label is the admin's "Slider" text. Written as an action ("View the gallery"), it reads
 * "Slide to view the gallery"; written as an instruction already ("Slide to explore"), as is.
 *
 * Coming back: Next keeps a page the visitor has left alive in the background, and shows that same
 * one again on Back. The slider would still be "Opening" from the trip it started. So every time
 * the page is left (its effects end), and on a return from the browser's back-forward cache, the
 * slider is put back as new: idle, at the start, ready to slide again.
 */
export function HeroSlide({ label, href }: { label: string; href: string }) {
  const router = useRouter();
  const external = /^https?:\/\//.test(href);
  const [round, setRound] = useState(0);
  const text = /^slide\b/i.test(label) ? label : `Slide to ${label.charAt(0).toLowerCase()}${label.slice(1)}`;

  // Mobile first: the track starts at the size a 320px phone can hold, and takes the largest size
  // whose whole label fits the width it is given, again whenever that width changes.
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<GlassSlideSize>("lg");
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // A hidden copy of the label in the slider's own font, kept outside it (React owns what is
    // inside), measured at each size's type. (A canvas did not resolve the site's font name.)
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;visibility:hidden;white-space:nowrap;pointer-events:none;font-weight:500;left:0;top:0";
    probe.style.fontFamily = getComputedStyle(el).fontFamily;
    probe.textContent = text;
    document.body.append(probe);
    const fits = (s: GlassSlideSize) => {
      const fit = FIT[s];
      probe.style.fontSize = `${fit.font}px`;
      return fit.lead + probe.getBoundingClientRect().width + fit.end <= el.clientWidth;
    };
    const pick = () => setSize((["xl", "lg", "md"] as const).find(fits) ?? "sm");
    pick();
    const ro = new ResizeObserver(pick);
    ro.observe(el);
    // The face of the label may arrive after the first pick, at another width.
    document.fonts?.ready.then(pick);
    return () => {
      ro.disconnect();
      probe.remove();
    };
  }, [text]);

  // The page is fetched while the visitor reads the hero, so the slide opens it at once.
  useEffect(() => {
    if (!external) router.prefetch(href);
  }, [router, href, external]);

  useEffect(() => {
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) setRound((r) => r + 1);
    };
    addEventListener("pageshow", restored);
    return () => {
      removeEventListener("pageshow", restored);
      // The page is being left (or hidden until Back): a fresh slider waits for the return.
      setRound((r) => r + 1);
    };
  }, []);

  return (
    // `data-tone="dark"`: the track's own dark-surface colours, for the photo behind it.
    <div ref={box} data-tone="dark" className="hero-slide w-full max-w-sm">
      <GlassSlideToConfirm
        key={round}
        size={size}
        pendingLabel="Opening"
        fillClassName="bg-white text-[#0b0b0c]"
        className="backdrop-blur-md"
        onConfirm={() => {
          if (external) window.location.assign(href);
          else router.push(href);
          // Stays "Opening" until the next page replaces this one (see above for the way back).
          return new Promise(() => {});
        }}
      >
        {text}
      </GlassSlideToConfirm>
    </div>
  );
}
