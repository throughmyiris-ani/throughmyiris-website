import type { MetadataRoute } from "next";
import { getContent } from "@/lib/data";

export const dynamic = "force-static";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { seo } = await getContent();
  const base = (seo.siteUrl || process.env.SITE_URL || "").replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/admin"] }],
    sitemap: base ? `${base}/sitemap.xml` : undefined,
  };
}
