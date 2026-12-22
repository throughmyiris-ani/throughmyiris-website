import { getGallery } from "@/lib/data";

/** Paged gallery feed for the infinite gallery. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  const limit = Math.min(60, Math.max(1, parseInt(url.searchParams.get("limit") || "24", 10) || 24));
  const category = url.searchParams.get("category") || "all";

  const { items } = await getGallery();
  const filtered = category === "all" ? items : items.filter((i) => i.categoryId === category);
  const page = filtered.slice(offset, offset + limit);

  return Response.json(
    { items: page, total: filtered.length, nextOffset: offset + page.length },
    { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=600" } },
  );
}
