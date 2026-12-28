import { handleEnquiry } from "./enquiry.js";

/**
 * Runs only for /photos/* and /api/* (see run_worker_first in wrangler.jsonc); every page is a plain static file.
 * Photos are kept in Cloudflare KV as `<id>/<width>.webp`, because this repo is public.
 */
const PHOTO = /^\/photos\/([\w-]{10,100}\/(?:480|1200|2400)\.webp)$/;
const YEAR = 31536000;

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/enquiry") return handleEnquiry(request, env);
    const key = PHOTO.exec(url.pathname)?.[1];
    if (!key) return env.ASSETS.fetch(request);
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });

    // The nearest Cloudflare location keeps a copy, so most views never read KV.
    const cacheKey = new Request(url.origin + url.pathname);
    let response = await caches.default.match(cacheKey);
    if (!response) {
      const photo = await env.PHOTOS.get(key, { type: "arrayBuffer", cacheTtl: 86400 });
      if (!photo) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
      response = new Response(photo, {
        headers: {
          "content-type": "image/webp",
          "cache-control": `public, max-age=${YEAR}, immutable`,
          "x-content-type-options": "nosniff",
        },
      });
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
    }
    return request.method === "HEAD" ? new Response(null, response) : response;
  },
};

export default worker;
