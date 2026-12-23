import Link from "next/link";
import { GlassLink } from "@/components/GlassLink";
import { getCarousel, getContent, getGallery } from "@/lib/data";
import type { MediaRef } from "@/lib/types";
import { Media } from "@/components/Media";
import { HeroSlideshow } from "@/components/site/HeroSlideshow";
import { HeroSlide } from "@/components/site/HeroSlide";
import { ScrollStatement } from "@/components/site/ScrollStatement";
import { FlowReel } from "@/components/site/FlowReel";
import { SectionHeading } from "@/components/site/SectionHeading";
import { Reveal } from "@/components/site/Reveal";
import { TestimonialCarousel } from "@/components/site/TestimonialCarousel";
import { CtaBand } from "@/components/site/CtaBand";

export default async function HomePage() {
  const [content, gallery, carousel] = await Promise.all([getContent(), getGallery(), getCarousel()]);
  const { hero, statement, flow, services, stats, about, testimonials, cta } = content.home;

  const images = gallery.items.filter((i) => i.mime.startsWith("image/"));
  const featured = images.filter((i) => i.featured);
  const asRef = (i: (typeof images)[number]): MediaRef => ({ id: i.id, w: i.w, h: i.h, mime: i.mime, alt: i.caption });

  // Slides picked in the admin, else the Drive "Home carousel" folder, else featured (or latest) gallery photos.
  const heroMedia = hero.media.length
    ? hero.media
    : carousel.length
      ? carousel
      : (featured.length ? featured : images).slice(0, 4).map(asRef);

  // A service card named like a gallery folder ("Weddings") shows that folder's newest photo
  // and opens the gallery on that filter.
  const categoryFor = (title: string) => gallery.categories.find((c) => c.name.trim().toLowerCase() === title.trim().toLowerCase());
  const serviceImage = (title: string, i: number) => {
    const cat = categoryFor(title);
    const photo = cat ? images.find((im) => im.categoryId === cat.id) : images[i * 3];
    return photo ? asRef(photo) : null;
  };
  const serviceHref = (title: string, href: string) => {
    const cat = categoryFor(title);
    return (!href || href === "/gallery") && cat?.count ? `/gallery?category=${encodeURIComponent(cat.name)}` : href || "/gallery";
  };

  const reelSource =
    flow.source === "custom" && flow.images.length
      ? flow.images.map((m) => ({ id: m.id, w: m.w, h: m.h, alt: m.alt ?? "" }))
      : (flow.source === "featured" && featured.length >= 4 ? featured : images)
          .slice(0, 24)
          .map((i) => ({ id: i.id, w: i.w, h: i.h, alt: i.caption }));

  const quotes = content.testimonials.items
    .filter((t) => t.featured && t.quote)
    .map((t) => ({ quote: t.quote, name: t.name, meta: [t.event, t.location, t.date].filter(Boolean).join(" · ") }));

  return (
    <>
      {/* ------------------------------------------------------------ Hero -- */}
      {/* Off screen, the hero is not rendered at all (`content-visibility`): its zoom, scroll cue,
          slider shimmer and glass stop costing the page a restyle on every scrolled frame. Its height
          is fixed, so skipping it moves nothing. */}
      <section className="relative flex h-[100svh] min-h-[560px] items-end overflow-hidden bg-[#0b0b0c] text-white [content-visibility:auto]" data-on-dark="true">
        <HeroSlideshow
          slides={heroMedia.map((m, i) => (
            <Media key={m.id} media={m} fill sizes="(max-aspect-ratio: 3/4) 250vw, (max-aspect-ratio: 1/1) 160vw, 100vw" preload={i === 0} eager quality={75} alt={m.alt || content.brand.name} />
          ))}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(0,0,0,${hero.overlay / 200}) 0%, rgba(0,0,0,${hero.overlay / 300}) 40%, rgba(0,0,0,${Math.min(0.85, hero.overlay / 100 + 0.25)}) 100%)`,
          }}
        />
        <div className="container-x relative pb-[max(6rem,calc(env(safe-area-inset-bottom)+5rem))] md:pb-28">
          <div className="max-w-6xl">
            {hero.eyebrow && (
              <p className="rise t-eyebrow !text-white/75" style={{ "--d": "100ms" } as React.CSSProperties}>
                {hero.eyebrow}
              </p>
            )}
            <h1 className="rise t-display mt-5" style={{ "--d": "220ms" } as React.CSSProperties}>
              {hero.title}
            </h1>
            {hero.subtitle && (
              <p className="rise t-lead mt-6 max-w-xl text-white/80" style={{ "--d": "380ms" } as React.CSSProperties}>
                {hero.subtitle}
              </p>
            )}
            {hero.primaryCta.label && (
              <div className="rise mt-9" style={{ "--d": "520ms" } as React.CSSProperties}>
                <HeroSlide label={hero.primaryCta.label} href={hero.primaryCta.href || "/gallery"} />
              </div>
            )}
            {/* Phones: the second action as a quiet line under the slider. */}
            {hero.secondaryCta.label && (
              <Link
                href={hero.secondaryCta.href || "/contact"}
                className="rise mt-5 inline-flex items-center gap-1.5 text-[15px] font-medium text-white/80 underline decoration-white/35 underline-offset-4 transition-colors hover:text-white md:hidden"
                style={{ "--d": "640ms" } as React.CSSProperties}
              >
                {hero.secondaryCta.label}
                <span aria-hidden>→</span>
              </Link>
            )}
          </div>
        </div>
        {/* Larger screens: the second action tucked into the corner, above the scroll cue. */}
        {hero.secondaryCta.label && (
          <div className="rise absolute right-[var(--gutter)] bottom-[8.75rem] hidden md:block" style={{ "--d": "640ms" } as React.CSSProperties}>
            <GlassLink href={hero.secondaryCta.href || "/contact"} size="md" tint={0.18}>
              {hero.secondaryCta.label}
              <span aria-hidden>→</span>
            </GlassLink>
          </div>
        )}
        <div aria-hidden className="absolute bottom-7 right-[var(--gutter)] hidden items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-white/60 md:flex">
          Scroll
          <span className="block h-8 w-px bg-white/50" style={{ animation: "cue 2.4s ease-in-out infinite" }} />
        </div>
      </section>

      {/* ------------------------------------------------------- Statement -- */}
      {statement.text && (
        <section className="section-y container-x">
          <div className="mx-auto max-w-5xl">
            {statement.eyebrow && <p className="t-eyebrow mb-8">{statement.eyebrow}</p>}
            <ScrollStatement text={statement.text} className="t-statement" />
            {statement.signature && <p className="mt-10 text-[15px] text-muted">{statement.signature}</p>}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------ Flow reel --- */}
      {reelSource.length > 0 && (
        <section className="pb-[clamp(80px,11vw,176px)]" aria-label={flow.title}>
          <SectionHeading
            className="container-x mb-12 md:mb-16"
            eyebrow={flow.eyebrow}
            title={flow.title}
            subtitle={flow.subtitle}
            action={flow.cta}
          />
          <FlowReel items={reelSource} href={flow.cta.href || "/gallery"} />
        </section>
      )}

      {/* -------------------------------------------------------- Services -- */}
      {services.items.length > 0 && (
        <section className="bg-surface section-y">
          <div className="container-x">
            <SectionHeading eyebrow={services.eyebrow} title={services.title} subtitle={services.subtitle} align="center" className="mb-14 md:mb-20" />
            <div className="grid gap-3 md:grid-cols-2">
              {services.items.map((s, i) => (
                <Reveal key={i} delay={(i % 2) * 0.08}>
                  <Link
                    href={serviceHref(s.title, s.href)}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-[18px] bg-[#111] text-white sm:aspect-[5/4] md:aspect-[4/5] lg:aspect-[5/4]"
                  >
                    <Media
                      media={s.image ?? serviceImage(s.title, i)}
                      fill
                      sizes="(min-width: 768px) 50vw, 100vw"
                      className="transition-transform duration-[1.6s] ease-out group-hover:scale-[1.04]"
                      alt={s.title}
                    />
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/5 to-black/30" />
                    <div className="absolute inset-x-0 top-0 p-7 text-center md:p-10">
                      <h3 className="t-h3">{s.title}</h3>
                      <p className="mx-auto mt-3 max-w-sm text-[15px] text-white/80 md:text-[17px]">{s.description}</p>
                      <span className="link-arrow mt-4 !text-[15px] text-white">Explore</span>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ----------------------------------------------------------- Stats -- */}
      {stats.items.length > 0 && (
        <section className="container-x py-20 md:py-28">
          <dl className="grid grid-cols-2 gap-y-12 lg:grid-cols-4">
            {stats.items.map((s, i) => (
              <Reveal key={i} delay={i * 0.06} className="border-l hairline pl-5 md:pl-8">
                <dt className="sr-only">{s.label}</dt>
                <dd>
                  <span className="block font-display text-[clamp(2.8rem,6vw,5.5rem)] leading-none tracking-[-0.02em]">{s.value}</span>
                  <span className="mt-3 block text-[14px] text-muted">{s.label}</span>
                </dd>
              </Reveal>
            ))}
          </dl>
        </section>
      )}

      {/* ----------------------------------------------------------- About -- */}
      <section className="container-x pb-[clamp(80px,11vw,176px)]">
        <div className="grid items-center gap-10 md:grid-cols-12 md:gap-16">
          <Reveal className="md:col-span-6 lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[18px]">
              <Media
                media={about.image ?? (images[1] ? asRef(images[1]) : null)}
                fill
                sizes="(min-width: 1024px) 40vw, (min-width: 768px) 50vw, 100vw"
                alt={about.title}
              />
            </div>
          </Reveal>
          <Reveal className="md:col-span-6 lg:col-span-6 lg:col-start-7" delay={0.1}>
            {about.eyebrow && <p className="t-eyebrow mb-5">{about.eyebrow}</p>}
            <h2 className="t-h2">{about.title}</h2>
            <p className="t-lead mt-6 max-w-xl text-muted">{about.text}</p>
            {about.cta.label && (
              <div className="mt-9">
                <GlassLink href={about.cta.href || "/about"} material="tinted" className="bg-ink text-paper">
                  {about.cta.label}
                </GlassLink>
              </div>
            )}
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------- Testimonials -- */}
      {quotes.length > 0 && (
        <section className="border-t hairline section-y">
          <div className="container-x">
            <SectionHeading eyebrow={testimonials.eyebrow} title={testimonials.title} align="center" className="mb-12" />
            <TestimonialCarousel items={quotes} />
            {testimonials.cta.label && (
              <div className="mt-10 text-center">
                <Link href={testimonials.cta.href || "/testimonials"} className="link-arrow">
                  {testimonials.cta.label}
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      <CtaBand title={cta.title} text={cta.text} button={cta.button} image={cta.image ?? (images[2] ? asRef(images[2]) : null)} />
    </>
  );
}
