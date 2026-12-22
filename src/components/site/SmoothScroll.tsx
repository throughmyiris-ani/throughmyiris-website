"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ReactLenis, useLenis } from "lenis/react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

/** Lenis smooth scrolling + lazily-loaded Motion features for the public site. */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const content = (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );

  if (reduced) return content;
  return (
    <ReactLenis
      root
      options={{ autoRaf: true, lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, anchors: { offset: -60 } }}
    >
      <ScrollReset />
      {content}
    </ReactLenis>
  );
}

/** Jump to top on route change (Lenis otherwise keeps its own scroll position). */
function ScrollReset() {
  const lenis = useLenis();
  const pathname = usePathname();
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true, force: true });
  }, [pathname, lenis]);
  return null;
}
