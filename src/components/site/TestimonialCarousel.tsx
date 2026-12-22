"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupText } from "@/components/liquid-glass/glass-button-group";

export type Quote = { quote: string; name: string; meta: string };

/** Large, calm crossfading quotes, stepped through with a glass button group. */
export function TestimonialCarousel({ items }: { items: Quote[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Advances only while the quotes are on screen and the tab is visible.
  useEffect(() => {
    const el = ref.current;
    if (items.length < 2 || paused || !el) return;
    let onScreen = false;
    const seen = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
    seen.observe(el);
    const t = setInterval(() => {
      if (onScreen && document.visibilityState === "visible") setIndex((i) => (i + 1) % items.length);
    }, 7000);
    return () => {
      clearInterval(t);
      seen.disconnect();
    };
  }, [items.length, paused]);

  if (!items.length) return null;
  const item = items[index];
  return (
    <div
      ref={ref}
      className="mx-auto max-w-5xl text-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="grid min-h-[16rem] place-items-center md:min-h-[18rem]" aria-live="polite">
        <AnimatePresence mode="wait">
          <m.figure
            key={index}
            initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -12, filter: "blur(6px)" }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <blockquote className="t-h3 mx-auto max-w-[32ch] !leading-[1.2]">“{item.quote}”</blockquote>
            <figcaption className="mt-8">
              <span className="block text-[15px] font-medium">{item.name}</span>
              {item.meta && <span className="mt-1 block text-[13px] text-muted">{item.meta}</span>}
            </figcaption>
          </m.figure>
        </AnimatePresence>
      </div>
      {items.length > 1 && (
        <div className="mt-10 flex justify-center">
          <GlassButtonGroup aria-label="Testimonials" size="md" material="tinted" className="bg-surface text-ink">
            <GlassButtonGroupItem aria-label="Previous testimonial" onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}>
              <ChevronLeft />
            </GlassButtonGroupItem>
            <GlassButtonGroupText className="min-w-14 text-center text-[13px] tabular-nums text-muted !opacity-100">
              {index + 1} / {items.length}
            </GlassButtonGroupText>
            <GlassButtonGroupItem aria-label="Next testimonial" onClick={() => setIndex((i) => (i + 1) % items.length)}>
              <ChevronRight />
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>
      )}
    </div>
  );
}
