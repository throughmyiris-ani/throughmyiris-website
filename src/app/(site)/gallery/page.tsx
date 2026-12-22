import type { Metadata } from "next";
import { getContent, getGallery } from "@/lib/data";
import { InfiniteGallery } from "@/components/site/InfiniteGallery";

export async function generateMetadata(): Promise<Metadata> {
  const { gallery } = await getContent();
  return { title: gallery.title, description: gallery.intro };
}

export default async function GalleryPage() {
  const [{ gallery }, { items, categories }] = await Promise.all([getContent(), getGallery()]);
  const initial = items.slice(0, gallery.pageSize);

  return (
    <div className="container-x pb-10 pt-[calc(var(--header-h)+clamp(56px,9vw,128px))]">
      <header className="mb-12 md:mb-16">
        {gallery.eyebrow && <p className="t-eyebrow rise mb-5">{gallery.eyebrow}</p>}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h1 className="t-h1 rise" style={{ "--d": "80ms" } as React.CSSProperties}>
            {gallery.title}
          </h1>
          {gallery.intro && (
            <p className="t-lead rise max-w-md text-muted md:text-right" style={{ "--d": "160ms" } as React.CSSProperties}>
              {gallery.intro}
            </p>
          )}
        </div>
      </header>
      <InfiniteGallery
        initial={initial}
        total={items.length}
        categories={categories}
        allLabel={gallery.allLabel}
        pageSize={gallery.pageSize}
        infinite={gallery.infinite}
        showCaptions={gallery.showCaptions}
      />
    </div>
  );
}
