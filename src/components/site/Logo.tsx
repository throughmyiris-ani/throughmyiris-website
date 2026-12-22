/* eslint-disable @next/next/no-img-element */

export type LogoImage = { src: string; srcSet?: string };

/**
 * The studio logo. A plain <img> (pre-optimised by the image pipeline at the
 * size it is shown) so it can be colour-inverted with CSS over dark imagery.
 */
export function Logo({ image, invert, lazy, className = "" }: { image: LogoImage; invert: boolean; lazy?: boolean; className?: string }) {
  return (
    <img
      src={image.src}
      srcSet={image.srcSet}
      alt=""
      width={72}
      height={72}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      data-invert={invert}
      className={`logo-ink shrink-0 object-contain ${className}`}
    />
  );
}
