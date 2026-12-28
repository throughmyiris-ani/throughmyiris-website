import { getGallery } from "@/lib/data";

export const dynamic = "force-static";

/** The whole photo list as one file; the gallery page pages through it in the browser. */
export async function GET() {
  return Response.json((await getGallery()).items);
}
