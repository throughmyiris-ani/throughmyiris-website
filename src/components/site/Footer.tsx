import Link from "next/link";
import type { Content } from "@/lib/types";
import type { NavItem } from "./Header";
import { Logo, type LogoImage } from "./Logo";
import { GlassLink } from "@/components/GlassLink";

type Props = { content: Content; items: NavItem[]; logo: LogoImage; year: number };

export function Footer({ content, items, logo, year }: Props) {
  const { contact, footer, brand } = content;
  const socials = [
    { label: "Instagram", href: contact.instagram },
    { label: "Facebook", href: contact.facebook },
    { label: "YouTube", href: contact.youtube },
    { label: "WhatsApp", href: contact.whatsapp ? `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}` : "" },
    // mailto: opens the visitor's own mail app.
    { label: "Email", href: contact.email ? `mailto:${contact.email}` : "" },
  ].filter((s) => s.href);

  return (
    <footer className="bg-[#0b0b0c] text-[#f5f5f7]" data-on-dark="true">
      <div className="container-x pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-20 md:pt-28">
        <div className="grid gap-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo lazy image={logo} invert={brand.invertLogoOnDark} className="mb-8 h-20 w-20" />
            <p className="t-h2 max-w-[14ch]">{footer.headline}</p>
            {footer.text && <p className="mt-5 max-w-sm text-[15px] text-white/60">{footer.text}</p>}
          </div>

          <nav aria-label="Footer" className="md:col-span-2">
            <p className="t-eyebrow !text-white/45">Explore</p>
            <ul className="mt-4 text-[15px] md:mt-5 md:space-y-3">
              {items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className="inline-flex min-h-11 items-center text-white/80 md:min-h-0 transition-colors hover:text-white">
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-5">
            <p className="t-eyebrow !text-white/45">Say hello</p>
            <ul className="mt-4 text-[15px] text-white/80 md:mt-5 md:space-y-3">
              {contact.phone && (
                <li>
                  <a className="inline-flex min-h-11 items-center hover:text-white md:min-h-0" href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>
                    {contact.phone}
                  </a>
                </li>
              )}
              {contact.email && (
                <li>
                  <a className="inline-flex min-h-11 items-center hover:text-white md:min-h-0" href={`mailto:${contact.email}`}>
                    {contact.email}
                  </a>
                </li>
              )}
              {contact.address && <li className="pt-2 text-white/55 md:pt-0">{contact.address}</li>}
            </ul>
            {socials.length > 0 && (
              <ul className="mt-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {socials.map((s) => (
                  <li key={s.label}>
                    <GlassLink href={s.href} external size="md" material="tinted" className="w-full bg-white/10 text-white sm:w-auto">
                      {s.label}
                    </GlassLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-3 border-t border-white/10 pt-6 text-[12px] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {brand.name}. {footer.copyright}
          </p>
          <p>{contact.address ? contact.address.split("—")[0].trim() : null}</p>
        </div>
      </div>
    </footer>
  );
}
