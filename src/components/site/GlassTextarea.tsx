"use client";

// A multi-line field in the same liquid glass as the form's GlassInputs. The kit has no textarea,
// so this is the kit's own recipe: a host marked `data-glass-host` whose first child is a
// GlassLayer, painted in the host's CSS background (tinted), with the same optics as the fields.

import type { TextareaHTMLAttributes } from "react";
import { GlassLayer, type GlassOptics } from "@/components/liquid-glass/glass-layer";

/** GlassInput's own optics with the button glass's rim and shadow: what ContactForm's text fields wear. */
export const FORM_GLASS: GlassOptics = {
  outlineColor: "#000000",
  outlineAlpha: 0.13,
  outlineWidth: 0.85,
  inner: 0.25,
  reflection: 0.25,
  caustic: 0.25,
  rim: 1,
  mirror: 0.25,
  saturation: 2,
  shadow: 1,
  shadowSoftness: 1,
  shadowOffset: 1,
  shadowFlush: false,
};

export function GlassTextarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div
      data-glass-host=""
      className={`relative cursor-text rounded-[24px] border border-black/10 bg-white text-ink has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-[#3291FF] ${className}`}
    >
      {/* The glass layer must be the host's first child. */}
      <GlassLayer material="tinted" tint={0.74} blur={3.5} swell={false} optics={FORM_GLASS} />
      <textarea
        {...rest}
        // A textarea does not stretch the host's glass while it is dragged taller: it keeps one height.
        className="relative block min-h-36 w-full resize-none bg-transparent px-[18px] py-[13px] text-[16px] leading-[1.45] font-medium outline-none placeholder:font-normal placeholder:text-ink/50"
      />
    </div>
  );
}
