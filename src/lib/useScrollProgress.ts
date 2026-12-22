"use client";

import { useEffect, type RefObject } from "react";
import { useMotionValue, type MotionValue } from "motion/react";

/**
 * How far the page has scrolled through an element, 0 to 1, as a MotionValue: a cheap stand-in for
 * Motion's `useScroll({ target, offset: ["start <start>", "end <end>"] })`.
 *
 * `start` and `end` are fractions of the viewport's height: 0 starts the progress when the element's
 * top reaches `start` of the way down the viewport, 1 when its bottom reaches `end` of the way down.
 *
 * Why not `useScroll`: it measures the page (scroll sizes, computed styles) on every scroll frame,
 * which makes the browser restyle the whole page each time. Here the element is measured only
 * when the page changes size, each scroll frame reads `scrollY` alone, and nothing listens at all
 * while the element is well away from the screen.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, start: number, end: number): MotionValue<number> {
  const progress = useMotionValue(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Scroll positions where the progress is 0 and 1.
    let from = 0;
    let to = 1;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const top = box.top + window.scrollY;
      const vh = window.innerHeight;
      from = top - start * vh;
      to = Math.max(from + 1, top + box.height - end * vh);
    };
    const update = () => {
      const p = Math.min(1, Math.max(0, (window.scrollY - from) / (to - from)));
      if (p !== progress.get()) progress.set(p);
    };
    const resized = () => {
      measure();
      update();
    };

    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) addEventListener("scroll", update, { passive: true });
      else removeEventListener("scroll", update);
      // Leaving: settle at the end it left by (0 or 1), for a fast fling past it.
      update();
    };
    // Listen from a screen's height before the element until a screen's height after it.
    const near = new IntersectionObserver(([e]) => listen(e.isIntersecting), { rootMargin: "100% 0px" });
    near.observe(el);
    // The page above can grow (images, fonts) and move the element: measure again then.
    const grown = new ResizeObserver(resized);
    grown.observe(document.documentElement);
    addEventListener("resize", resized);
    resized();

    return () => {
      near.disconnect();
      grown.disconnect();
      removeEventListener("resize", resized);
      listen(false);
    };
  }, [ref, start, end, progress]);

  return progress;
}
