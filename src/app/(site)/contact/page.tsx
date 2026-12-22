import type { Metadata } from "next";
import { getContent } from "@/lib/data";
import { Media } from "@/components/Media";
import { ContactForm } from "@/components/site/ContactForm";

export async function generateMetadata(): Promise<Metadata> {
  const { contactPage } = await getContent();
  return { title: contactPage.eyebrow || "Contact", description: contactPage.text };
}

export default async function ContactPage() {
  const { contactPage: page, contact } = await getContent();
  const details = [
    contact.phone && { label: "Call", value: contact.phone, href: `tel:${contact.phone.replace(/[^+\d]/g, "")}` },
    contact.whatsapp && { label: "WhatsApp", value: "Message us", href: `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}` },
    contact.email && { label: "Email", value: contact.email, href: `mailto:${contact.email}` },
    contact.instagram && { label: "Instagram", value: "@" + contact.instagram.replace(/\/$/, "").split("/").pop(), href: contact.instagram },
    contact.address && { label: "Based in", value: contact.address, href: contact.mapUrl || "" },
    contact.hours && { label: "Hours", value: contact.hours, href: "" },
  ].filter(Boolean) as { label: string; value: string; href: string }[];

  return (
    <section className="container-x pb-24 pt-[calc(var(--header-h)+clamp(56px,9vw,128px))] md:pb-36">
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          {page.eyebrow && <p className="t-eyebrow rise mb-5">{page.eyebrow}</p>}
          <h1 className="t-h1 rise" style={{ "--d": "80ms" } as React.CSSProperties}>
            {page.title}
          </h1>
          <p className="t-lead rise mt-7 max-w-md text-muted" style={{ "--d": "160ms" } as React.CSSProperties}>
            {page.text}
          </p>
          <dl className="rise mt-12 divide-y divide-[var(--line)] border-y hairline" style={{ "--d": "240ms" } as React.CSSProperties}>
            {details.map((d) => (
              <div key={d.label} className="flex items-baseline justify-between gap-4 py-4 xs:gap-6">
                <dt className="shrink-0 whitespace-nowrap text-[13px] text-muted">{d.label}</dt>
                <dd className="min-w-0 text-right text-[15px] [overflow-wrap:anywhere]">
                  {d.href ? (
                    <a href={d.href} target={d.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="-my-3 inline-flex min-h-11 items-center hover:underline underline-offset-4">
                      {d.value}
                    </a>
                  ) : (
                    d.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {page.image && (
            <div className="relative mt-12 hidden aspect-[4/3] overflow-hidden rounded-[18px] lg:block">
              <Media media={page.image} fill sizes="40vw" alt="" />
            </div>
          )}
        </div>

        <div className="rise lg:col-span-7" style={{ "--d": "200ms" } as React.CSSProperties}>
          <div className="contact-glass rounded-[28px] p-5 sm:p-10 md:p-12">
            {page.formTitle && <p className="t-eyebrow mb-8">{page.formTitle}</p>}
            <ContactForm
              eventTypes={page.eventTypes}
              submitLabel={page.submitLabel}
              successTitle={page.successTitle}
              successText={page.successText}
              privacyNote={page.privacyNote}
              whatsapp={contact.whatsapp}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
