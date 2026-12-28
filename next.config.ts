import { existsSync } from "node:fs";
import type { NextConfig } from "next";

/**
 * Client photos are not in this public repo. A build that has them in public/photos serves its own;
 * a build from Git loads them from the hand-uploaded Pages project, until they move to R2.
 */
const photosUrl =
  process.env.NEXT_PUBLIC_PHOTOS_URL || (existsSync("public/photos") ? "/photos" : "https://throughmyiris.pages.dev/photos");

/**
 * Static build for Cloudflare Pages: `npm run build` writes plain files to `out/`.
 * Response headers live in `public/_headers`, because there is no Next.js server to send them.
 */
const nextConfig: NextConfig = {
  output: "export",
  env: { NEXT_PUBLIC_PHOTOS_URL: photosUrl },
  allowedDevOrigins: ["10.*.*.*", "172.*.*.*", "192.168.*.*", "*.local"],
  images: {
    // Photos are resized once, when they are added (see src/lib/photo-loader.ts).
    loader: "custom",
    loaderFile: "./src/lib/photo-loader.ts",
    qualities: [60, 75, 85],
    deviceSizes: [480, 1200, 2400],
    imageSizes: [160],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "motion"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
