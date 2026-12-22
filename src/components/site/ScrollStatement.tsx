"use client";

import { useRef } from "react";
import { m, useTransform, type MotionValue } from "motion/react";
import { useScrollProgress } from "@/lib/useScrollProgress";

/** A large statement whose words light up as you scroll through it. */
export function ScrollStatement({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // From its top at 90% down the screen to its bottom at 70%: every word is lit while the whole
  // statement is still in view, which on a short phone screen is the only time it is read.
  const scrollYProgress = useScrollProgress(ref, 0.9, 0.7);
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <p ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, i) => (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
            {word}
          </Word>
        ))}
      </span>
    </p>
  );
}

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.46, 1]);
  return (
    <>
      <m.span style={{ opacity }}>{children}</m.span>{" "}
    </>
  );
}
