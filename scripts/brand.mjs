// Builds brand assets from the source logo: a transparent logo (black ink on
// alpha, so CSS can invert it to white over photos), app icons and an OG image.
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = process.argv[2] || path.resolve(root, "..", "TMI Logo.jpg");

const { data, info } = await sharp(src).greyscale().raw().toBuffer({ resolveWithObject: true });
const rgba = Buffer.alloc(info.width * info.height * 4);
for (let i = 0; i < info.width * info.height; i++) {
  // Darkness -> alpha, with a soft threshold to remove JPEG noise on the white background.
  const darkness = 255 - data[i];
  const a = darkness < 18 ? 0 : Math.min(255, Math.round((darkness - 18) * (255 / 200)));
  rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = 0;
  rgba[i * 4 + 3] = a;
}
const transparent = sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } });
const trimmed = await transparent.png().toBuffer().then((b) => sharp(b).trim().png().toBuffer());
await sharp(trimmed).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toFile(path.join(root, "public/brand/logo.png"));

const onWhite = (size, pad) =>
  sharp(trimmed)
    .resize(size - pad * 2, size - pad * 2, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .flatten({ background: "#ffffff" });

await onWhite(512, 24).png().toFile(path.join(root, "src/app/icon.png"));
await onWhite(180, 10).png().toFile(path.join(root, "src/app/apple-icon.png"));

const ogLogo = await sharp(trimmed).resize(420, 420, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#ffffff" } })
  .composite([{ input: ogLogo, gravity: "center" }])
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile(path.join(root, "public/brand/og.jpg"));
console.log("Brand assets written.");
