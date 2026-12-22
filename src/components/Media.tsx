import Image from "next/image";
import type { MediaRef } from "@/lib/types";
import { mediaUrl } from "@/lib/schema";

type Props = {
  media: MediaRef | null | undefined;
  alt?: string;
  sizes: string;
  className?: string;
  /** Fill the (relative, sized) parent — object-cover. */
  fill?: boolean;
  preload?: boolean;
  /** Load immediately without the high-priority preload (e.g. later hero slides). */
  eager?: boolean;
  quality?: 60 | 75 | 85;
  /** Videos only: autoplay silently as ambient footage. */
  ambient?: boolean;
};

/**
 * Renders a CMS image (optimised AVIF/WebP via next/image) or video. Falls back
 * to a quiet placeholder when nothing has been chosen yet.
 */
export function Media({ media, alt, sizes, className = "", fill, preload, eager, quality = 75, ambient = true }: Props) {
  if (!media) return <Placeholder className={className} fill={fill} />;
  const src = mediaUrl(media.id);
  const label = alt ?? media.alt ?? "";

  if (media.mime.startsWith("video/")) {
    return (
      <video
        src={src}
        className={`${fill ? "absolute inset-0 h-full w-full object-cover" : "h-auto w-full"} ${className}`}
        autoPlay={ambient}
        muted
        loop={ambient}
        playsInline
        preload={preload ? "auto" : "metadata"}
        aria-label={label || undefined}
        width={fill ? undefined : media.w}
        height={fill ? undefined : media.h}
      />
    );
  }

  if (fill) {
    return (
      <Image
        src={src}
        alt={label}
        fill
        sizes={sizes}
        quality={quality}
        preload={preload}
        loading={preload || eager ? "eager" : "lazy"}
        className={`object-cover ${className}`}
      />
    );
  }
  return (
    <Image
      src={src}
      alt={label}
      width={media.w}
      height={media.h}
      sizes={sizes}
      quality={quality}
      preload={preload}
      loading={preload || eager ? "eager" : "lazy"}
      className={`h-auto w-full ${className}`}
    />
  );
}

export function Placeholder({ className = "", fill }: { className?: string; fill?: boolean }) {
  return (
    <div
      aria-hidden
      className={`img-placeholder flex items-center justify-center overflow-hidden ${fill ? "absolute inset-0" : "aspect-[4/5] w-full"} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="" loading="lazy" className="w-[22%] max-w-[120px] opacity-[0.08]" />
    </div>
  );
}
