import { isPublicMedia } from "@/lib/cms";
import { getStore } from "@/lib/store";

/**
 * Streams an image or video from the CMS (Google Drive or local). Only files
 * inside Gallery/ or Media/ are served. Supports Range requests so videos can
 * seek, and sends long-lived cache headers (a file id's bytes never change).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/media/[id]">) {
  const { id } = await ctx.params;
  if (!(await isPublicMedia(id))) return new Response("Not found", { status: 404 });

  const res = await getStore().download(id, request.headers.get("range"));
  if (!res.body) return new Response(null, { status: res.status === 416 ? 416 : 404, headers: res.headers });

  const headers = new Headers(res.headers);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  headers.set("content-disposition", "inline");
  return new Response(res.body, { status: res.status, headers });
}
