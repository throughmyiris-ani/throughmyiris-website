import { getImageProps } from "next/image";
import { cacheLife } from "next/cache";
import { getContent } from "@/lib/data";
import { mediaUrl } from "@/lib/schema";
import { Header, type NavItem } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { SmoothScroll } from "@/components/site/SmoothScroll";
import { JsonLd } from "@/components/site/JsonLd";
import type { LogoImage } from "@/components/site/Logo";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [content, year] = await Promise.all([getContent(), currentYear()]);
  const { nav, brand, contact } = content;

  const items: NavItem[] = [
    { href: "/", label: nav.home },
    { href: "/gallery", label: nav.gallery },
    { href: "/about", label: nav.about },
    { href: "/testimonials", label: nav.testimonials },
    { href: "/contact", label: nav.contact },
  ];
  // Optimised at the size each slot displays it (with a 2x variant), instead
  // of shipping the full-size source to every page.
  const logoAt = (size: number): LogoImage => {
    const { src, srcSet } = getImageProps({
      src: brand.logo ? mediaUrl(brand.logo.id) : "/brand/logo.png",
      alt: "",
      width: size,
      height: size,
      quality: 85,
    }).props;
    return { src, srcSet };
  };

  return (
    <SmoothScroll>
      <JsonLd content={content} />
      <Header
        items={items}
        cta={{ href: "/contact", label: nav.cta }}
        brand={{
          name: brand.name,
          tagline: brand.tagline,
          logo: logoAt(36),
          invertOnDark: brand.invertLogoOnDark,
          showWordmark: brand.showWordmark,
        }}
        contact={{ phone: contact.phone, email: contact.email, instagram: contact.instagram }}
      />
      <main id="main" className="overflow-x-clip">{children}</main>
      <Footer content={content} items={items} logo={logoAt(80)} year={year} />
    </SmoothScroll>
  );
}

async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
