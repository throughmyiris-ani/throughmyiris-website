import Link from "next/link";
import Image from "next/image";
import { mediaUrl } from "@/lib/schema";

type Item = { id: string; w: number; h: number; alt: string };

/**
 * Two rows of photographs drifting endlessly in opposite directions (pure CSS,
 * GPU-composited; pauses on hover and for reduced-motion users).
 *
 * Each row skips its rendering while off screen (`content-visibility: auto`): its animation stops
 * costing the main thread a restyle on every frame something else draws (the hero's glass, a scroll).
 * The size it keeps meanwhile is the row's own height at each breakpoint, so nothing shifts.
 */
export function FlowReel({ items, href }: { items: Item[]; href: string }) {
  if (items.length === 0) return null;
  const rowA = items.filter((_, i) => i % 2 === 0);
  const rowB = items.filter((_, i) => i % 2 === 1);
  return (
    <div className="space-y-3 md:space-y-4">
      <Row items={rowA.length ? rowA : items} href={href} reverse={false} />
      {rowB.length > 2 && <Row items={rowB} href={href} reverse />}
    </div>
  );
}

function Row({ items, href, reverse }: { items: Item[]; href: string; reverse: boolean }) {
  // Repeat short rows so one copy is always wider than the screen.
  let base = items;
  while (base.length < 8) base = [...base, ...items];
  const loop = [...base, ...base];
  return (
    <div
      className="marquee relative overflow-hidden [content-visibility:auto] [contain-intrinsic-size:auto_200px] xs:[contain-intrinsic-size:auto_240px] md:[contain-intrinsic-size:auto_320px] xl:[contain-intrinsic-size:auto_400px] 3xl:[contain-intrinsic-size:auto_480px]"
      aria-hidden={reverse}
    >
      <div
        className="marquee-track flex w-max gap-3 md:gap-4"
        style={
          {
            "--marquee-duration": `${base.length * 7}s`,
            "--marquee-direction": reverse ? "reverse" : "normal",
          } as React.CSSProperties
        }
      >
        {loop.map((item, i) => {
          const ar = item.w / item.h;
          return (
            <Link
              key={`${item.id}-${i}`}
              href={href}
              tabIndex={i < base.length && !reverse ? 0 : -1}
              aria-label={item.alt || "Open the gallery"}
              className="group relative block h-[200px] shrink-0 overflow-hidden rounded-[6px] bg-surface xs:h-[240px] md:h-[320px] xl:h-[400px] 3xl:h-[480px]"
              style={{ aspectRatio: String(ar) }}
            >
              <Image
                src={mediaUrl(item.id)}
                alt={i < base.length ? item.alt : ""}
                fill
                sizes={`(min-width: 1920px) ${Math.round(480 * ar)}px, (min-width: 1280px) ${Math.round(400 * ar)}px, (min-width: 768px) ${Math.round(320 * ar)}px, ${Math.round(240 * ar)}px`}
                quality={60}
                className="object-cover transition-transform duration-[1.4s] ease-out group-hover:scale-[1.04]"
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
