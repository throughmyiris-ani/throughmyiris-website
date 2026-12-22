/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { getContent } from "@/lib/data";
import { mediaUrl } from "@/lib/schema";
import { toEmbedUrl, youtubeThumb } from "@/lib/embed";
import { Media } from "@/components/Media";
import { Reveal } from "@/components/site/Reveal";
import { SectionHeading } from "@/components/site/SectionHeading";
import { VideoTestimonials, type VideoCard } from "@/components/site/VideoTestimonials";
import { Team } from "@/components/site/Team";
import { CtaBand } from "@/components/site/CtaBand";

export async function generateMetadata(): Promise<Metadata> {
  const { testimonials } = await getContent();
  return { title: testimonials.hero.eyebrow || "Testimonials", description: testimonials.hero.text };
}

export default async function TestimonialsPage() {
  const content = await getContent();
  const { testimonials, team, home } = content;
  const meta = (t: (typeof testimonials.items)[number]) => [t.event, t.location, t.date].filter(Boolean).join(" · ");

  const videos: VideoCard[] = testimonials.items.flatMap((t) => {
    const embed = t.videoUrl ? toEmbedUrl(t.videoUrl) : null;
    if (!t.video && !embed) return [];
    const thumb = t.videoUrl ? youtubeThumb(t.videoUrl) : null;
    const poster = t.photo ? (
      <Media media={t.photo} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" alt={t.name} />
    ) : thumb ? (
      <img src={thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
    ) : t.video ? (
      <video src={`${mediaUrl(t.video.id)}#t=0.5`} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
    ) : null;
    return [
      {
        name: t.name,
        meta: meta(t),
        quote: t.quote,
        poster,
        src: t.video ? mediaUrl(t.video.id) : embed!,
        embed: !t.video,
      },
    ];
  });

  const quotes = testimonials.items.filter((t) => t.quote);

  return (
    <>
      <section className="container-x pb-16 pt-[calc(var(--header-h)+clamp(56px,9vw,128px))] text-center md:pb-24">
        {testimonials.hero.eyebrow && <p className="t-eyebrow rise mb-5">{testimonials.hero.eyebrow}</p>}
        <h1 className="t-h1 rise mx-auto max-w-5xl" style={{ "--d": "80ms" } as React.CSSProperties}>
          {testimonials.hero.title}
        </h1>
        {testimonials.hero.text && (
          <p className="t-lead rise mx-auto mt-7 max-w-2xl text-muted" style={{ "--d": "160ms" } as React.CSSProperties}>
            {testimonials.hero.text}
          </p>
        )}
      </section>

      {videos.length > 0 && (
        <section className="container-x pb-[clamp(80px,11vw,176px)]">
          <SectionHeading title={testimonials.videosTitle} subtitle={testimonials.videosSubtitle} className="mb-10 md:mb-14" />
          <VideoTestimonials items={videos} />
        </section>
      )}

      {quotes.length > 0 && (
        <section className="bg-surface section-y">
          <div className="container-x">
            <SectionHeading title={testimonials.quotesTitle} className="mb-12 md:mb-16" />
            <div className="columns-1 gap-4 md:columns-2 xl:columns-3">
              {quotes.map((t, i) => (
                <Reveal key={i} delay={(i % 3) * 0.06} className="mb-4 break-inside-avoid">
                  <figure className="rounded-[18px] bg-paper p-7 md:p-9">
                    <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden className="mb-6 opacity-25">
                      <path d="M0 20V12C0 5 4 1 11 0l1 3C8 4 6 7 6 10h5v10H0zm16 0V12c0-7 4-11 11-12l1 3c-4 1-6 4-6 7h5v10H16z" fill="currentColor" />
                    </svg>
                    <blockquote className="font-display text-[clamp(1.35rem,1.1rem+0.8vw,1.75rem)] leading-[1.3] tracking-[-0.01em]">
                      {t.quote}
                    </blockquote>
                    <figcaption className="mt-7 flex items-center gap-3">
                      {t.photo && (
                        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full">
                          <Media media={t.photo} fill sizes="44px" alt="" />
                        </span>
                      )}
                      <span>
                        <span className="block text-[15px] font-medium">{t.name}</span>
                        <span className="block text-[13px] text-muted">{meta(t)}</span>
                      </span>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {testimonials.showTeam && <Team team={team} />}
      <CtaBand title={home.cta.title} text={home.cta.text} button={home.cta.button} />
    </>
  );
}
