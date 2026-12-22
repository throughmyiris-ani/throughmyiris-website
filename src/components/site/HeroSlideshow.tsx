"use client";

import { useEffect, useRef, useState } from "react";
import { m, useTransform } from "motion/react";
import { useScrollProgress } from "@/lib/useScrollProgress";

/** While a slide crossfades in and its zoom is quick: how long (ms), and how often the glass looks again (ms). */
const SETTLING = { for: 3500, every: 100 };
/** The rest of the slide, as the zoom slows to a stop. */
const DRIFTING = { every: 1000 };

/**
 * Full-bleed hero backdrop: crossfades between server-rendered slides with a
 * slow Ken Burns zoom, and drifts gently as the page scrolls (parallax). Slides only change while
 * the hero is on screen and the tab is visible.
 *
 * The liquid glass buttons over it read the photo behind them once, and again only on a scroll.
 * Glass reads the page again when a box it sits in scrolls, so while the photo moves the slideshow
 * says the page body "scrolled", on that timetable (often during the crossfade, seldom as the zoom
 * slows), and never while off screen. The body holds every glass, so none has to measure where it
 * is to know the event is its own (glass outside the box measures itself and the box each time); each just takes a new
 * picture the next time it is drawn, and only glass on screen (the hero's, the header's) is drawn.
 */
export function HeroSlideshow({ slides, interval = 6500 }: { slides: React.ReactNode[]; interval?: number }) {
  const [index, setIndex] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  // From the page's top until the hero has scrolled fully away.
  const scrollYProgress = useScrollProgress(ref, 0, 0);
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.06]);

  useEffect(() => {
    if (slides.length < 2) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const hero = ref.current;
    let onScreen = true;
    const seen = hero ? new IntersectionObserver(([e]) => (onScreen = e.isIntersecting)) : null;
    if (hero) seen!.observe(hero);
    // Off screen or in a hidden tab, the slide stays: no re-render, no crossfade, no glass work.
    const t = setInterval(() => {
      if (onScreen && document.visibilityState === "visible") setIndex((i) => (i + 1) % slides.length);
    }, interval);
    return () => {
      clearInterval(t);
      seen?.disconnect();
    };
  }, [slides.length, interval]);

  useEffect(() => {
    const hero = ref.current;
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let onScreen = true;
    const seen = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
    seen.observe(hero);
    // Timers, not a frame loop: a frame callback that runs every frame keeps the page's other
    // animations (the photo reel) restyling on the main thread every frame, even when it sends nothing.
    const since = performance.now();
    let timer = 0;
    const nudge = () => {
      if (onScreen && document.visibilityState === "visible") document.body.dispatchEvent(new Event("scroll"));
      timer = window.setTimeout(nudge, performance.now() - since < SETTLING.for ? SETTLING.every : DRIFTING.every);
    };
    nudge();
    return () => {
      clearTimeout(timer);
      seen.disconnect();
    };
  }, [index]);

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden bg-[#0b0b0c]">
      <m.div className="absolute inset-0" style={{ y, scale }}>
        {slides.map((slide, i) => (
          <div
            key={i}
            aria-hidden={i !== index}
            className="absolute inset-0 transition-opacity duration-[1800ms] ease-in-out"
            style={{ opacity: i === index ? 1 : 0 }}
          >
            <div
              className="absolute inset-0"
              style={{ animation: i === index ? `kenburns ${interval + 2000}ms ease-out both` : undefined }}
            >
              {slide}
            </div>
          </div>
        ))}
      </m.div>
    </div>
  );
}
