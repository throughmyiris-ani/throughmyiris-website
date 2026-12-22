import type { Metadata } from "next";
import { getContent, getGallery } from "@/lib/data";
import type { MediaRef } from "@/lib/types";
import { Media } from "@/components/Media";
import { Reveal } from "@/components/site/Reveal";
import { Team } from "@/components/site/Team";
import { CtaBand } from "@/components/site/CtaBand";

export async function generateMetadata(): Promise<Metadata> {
  const { about } = await getContent();
  return { title: about.hero.eyebrow || "About", description: about.hero.text };
}

export default async function AboutPage() {
  const [content, gallery] = await Promise.all([getContent(), getGallery()]);
  const { about, team } = content;
  const images = gallery.items.filter((i) => i.mime.startsWith("image/"));
  const fallback = (n: number): MediaRef | null =>
    images[n] ? { id: images[n].id, w: images[n].w, h: images[n].h, mime: images[n].mime } : null;
  const storyImages = about.story.images.length ? about.story.images : [fallback(4), fallback(5), fallback(6)].filter(Boolean) as MediaRef[];
  const paragraphs = about.story.text.split(/\n\s*\n/).filter(Boolean);

  return (
    <>
      {/* Intro */}
      <section className="container-x pb-20 pt-[calc(var(--header-h)+clamp(56px,9vw,128px))] md:pb-28">
        <div className="grid items-end gap-10 md:grid-cols-12 md:gap-12">
          <div className="md:col-span-7">
            {about.hero.eyebrow && <p className="t-eyebrow rise mb-5">{about.hero.eyebrow}</p>}
            <h1 className="t-h1 rise" style={{ "--d": "80ms" } as React.CSSProperties}>
              {about.hero.title}
            </h1>
            <p className="t-lead rise mt-7 max-w-xl text-muted" style={{ "--d": "160ms" } as React.CSSProperties}>
              {about.hero.text}
            </p>
          </div>
          <div className="rise md:col-span-5" style={{ "--d": "240ms" } as React.CSSProperties}>
            <div className="relative aspect-[4/5] overflow-hidden rounded-[18px]">
              <Media media={about.hero.image ?? fallback(0)} fill sizes="(min-width: 768px) 40vw, 100vw" preload alt={about.hero.title} />
            </div>
          </div>
        </div>
      </section>

      {/* Founder & partner */}
      {about.people.length > 0 && (
        <section className="border-t hairline section-y">
          <div className="container-x">
            {about.peopleTitle && (
              <Reveal>
                <h2 className="t-h2 mb-16 max-w-3xl md:mb-24">{about.peopleTitle}</h2>
              </Reveal>
            )}
            <div className="space-y-24 md:space-y-36">
              {about.people.map((p, i) => (
                <article key={i} className="grid items-center gap-10 md:grid-cols-12 md:gap-16">
                  <Reveal className={`md:col-span-5 ${i % 2 ? "md:order-2 md:col-start-8" : ""}`}>
                    <div className="relative aspect-[4/5] overflow-hidden rounded-[18px]">
                      <Media media={p.photo ?? fallback(2 + i)} fill sizes="(min-width: 768px) 42vw, 100vw" alt={p.name} />
                    </div>
                  </Reveal>
                  <Reveal className={`md:col-span-6 ${i % 2 ? "md:order-1 md:col-start-1" : "md:col-start-7"}`} delay={0.1}>
                    <p className="t-eyebrow mb-4">{p.role}</p>
                    <h3 className="t-h2">{p.name}</h3>
                    <p className="t-lead mt-6 max-w-xl text-muted">{p.bio}</p>
                    {p.instagram && (
                      <a href={p.instagram} target="_blank" rel="noreferrer" className="link-arrow mt-6">
                        Instagram
                      </a>
                    )}
                  </Reveal>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Story */}
      <section className="bg-surface section-y">
        <div className="container-x">
          <Reveal className="mx-auto max-w-3xl text-center">
            {about.story.eyebrow && <p className="t-eyebrow mb-5">{about.story.eyebrow}</p>}
            <h2 className="t-h2">{about.story.title}</h2>
            <div className="t-lead mt-8 space-y-5 text-muted">
              {paragraphs.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
            </div>
          </Reveal>
          {storyImages.length > 0 && (
            <div className="mt-16 grid grid-cols-2 gap-3 md:mt-24 md:grid-cols-3">
              {storyImages.slice(0, 3).map((img, i) => (
                <Reveal key={img.id} delay={i * 0.08} className={`${i === 1 ? "md:translate-y-16" : ""} ${i === 2 ? "col-span-2 md:col-span-1" : ""}`}>
                  <div className={`relative overflow-hidden rounded-[14px] ${i === 2 ? "aspect-[16/10] md:aspect-[4/5]" : "aspect-[4/5]"}`}>
                    <Media media={img} fill sizes="(min-width: 768px) 33vw, 50vw" alt="" />
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Values */}
      {about.values.items.length > 0 && (
        <section className="section-y container-x">
          <Reveal className="mb-14 max-w-3xl md:mb-20">
            {about.values.eyebrow && <p className="t-eyebrow mb-5">{about.values.eyebrow}</p>}
            <h2 className="t-h2">{about.values.title}</h2>
          </Reveal>
          <ol className="grid gap-12 md:grid-cols-3 md:gap-8">
            {about.values.items.map((v, i) => (
              <Reveal as="li" key={i} delay={i * 0.08} className="border-t border-ink pt-6">
                <span className="text-[13px] tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="t-h3 mt-6">{v.title}</h3>
                <p className="mt-3 max-w-sm text-muted">{v.text}</p>
              </Reveal>
            ))}
          </ol>
        </section>
      )}

      {about.showTeam && <Team team={team} />}
      <CtaBand title={about.cta.title} text={about.cta.text} button={about.cta.button} />
    </>
  );
}
