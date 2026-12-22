import { GlassLink } from "@/components/GlassLink";
import type { Link as LinkT, MediaRef } from "@/lib/types";
import { Media } from "@/components/Media";
import { Reveal } from "./Reveal";

/** Closing call-to-action: a full-bleed image (or solid black) with a headline. */
export function CtaBand({ title, text, button, image }: { title: string; text: string; button: LinkT; image?: MediaRef | null }) {
  return (
    <section className="relative isolate overflow-hidden bg-[#0b0b0c] text-white" data-on-dark="true">
      {image && (
        <>
          <Media media={image} fill sizes="(max-aspect-ratio: 3/4) 220vw, 100vw" alt="" className="-z-20" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-black/55" />
        </>
      )}
      <div className="container-x flex min-h-[70svh] flex-col items-center justify-center py-28 text-center">
        <Reveal>
          <h2 className="t-h1 mx-auto max-w-[16ch]">{title}</h2>
          {text && <p className="t-lead mx-auto mt-6 max-w-xl text-white/75">{text}</p>}
        </Reveal>
        {button.label && (
          <div className="mt-10">
            <GlassLink href={button.href || "/contact"} tint={0.18}>
              {button.label}
            </GlassLink>
          </div>
        )}
      </div>
    </section>
  );
}
