import type { NextConfig } from "next";

/**
 * Static build for Cloudflare Pages: `npm run build` writes plain files to `out/`.
 * Response headers live in `public/_headers`, because there is no Next.js server to send them.
 */
const nextConfig: NextConfig = {
  output: "export",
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
