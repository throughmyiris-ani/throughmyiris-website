import type { Content } from "@/lib/types";

/** Structured data so search engines understand the business. */
export function JsonLd({ content }: { content: Content }) {
  const { brand, seo, contact } = content;
  const data = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: brand.name,
    description: seo.description,
    url: seo.siteUrl || undefined,
    telephone: contact.phone || undefined,
    email: contact.email || undefined,
    address: contact.address || undefined,
    sameAs: [contact.instagram, contact.facebook, contact.youtube].filter(Boolean),
    knowsAbout: ["Wedding photography", "Portrait photography", "Event photography"],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
