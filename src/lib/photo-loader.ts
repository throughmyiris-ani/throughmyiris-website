/** Every photo is stored in these widths: `<photos>/<id>/<width>.webp`. */
export const PHOTO_WIDTHS = [480, 1200, 2400] as const;

/** Where photos are served from (worker/index.js). */
export const PHOTOS_URL = "/photos";

export function photoFile(src: string, width: number) {
  const size = PHOTO_WIDTHS.find((w) => w >= width) ?? PHOTO_WIDTHS[PHOTO_WIDTHS.length - 1];
  return `${src}/${size}.webp`;
}

/** next/image loader: picks the stored size that covers the width the browser asked for. */
export default function photoLoader({ src, width }: { src: string; width: number }) {
  if (src.startsWith(`${PHOTOS_URL}/`)) return photoFile(src, width);
  if (src === "/brand/logo.png" && width <= 160) return "/brand/logo-160.webp";
  return src;
}
