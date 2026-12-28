import { PHOTOS_URL } from "./photo-loader";

/**
 * Declarative description of every editable field. The admin UI renders forms
 * from this, so adding a field here (and to types/defaults) is all it takes to
 * make something new customisable.
 */
export type Accept = "image" | "video" | "any";

export type Field =
  | { type: "text"; key: string; label: string; help?: string; placeholder?: string }
  | { type: "textarea"; key: string; label: string; help?: string; rows?: number }
  | { type: "toggle"; key: string; label: string; help?: string }
  | { type: "select"; key: string; label: string; help?: string; options: { value: string; label: string }[] }
  | { type: "number"; key: string; label: string; help?: string; min: number; max: number; step?: number; suffix?: string }
  | { type: "color"; key: string; label: string }
  | { type: "link"; key: string; label: string; help?: string }
  | { type: "media"; key: string; label: string; help?: string; accept: Accept }
  | { type: "mediaList"; key: string; label: string; help?: string; accept: Accept }
  | { type: "tags"; key: string; label: string; help?: string }
  | { type: "themePreset"; key: string; label: string }
  | { type: "group"; key: string; label: string; help?: string; fields: Field[] }
  | {
      type: "list";
      key: string;
      label: string;
      help?: string;
      itemLabel: string;
      itemTitleKey: string;
      fields: Field[];
    };

export type Section = {
  id: string;
  label: string;
  group: "Site" | "Pages";
  description: string;
  /** Top-level key in Content. */
  path: string;
  /** Public page this section affects (for the "view" link). */
  preview?: string;
  fields: Field[];
};

const linkHelp = "Use a page path like /gallery or a full URL.";

export const SECTIONS: Section[] = [
  {
    id: "brand",
    label: "Brand",
    group: "Site",
    path: "brand",
    preview: "/",
    description: "Name, logo and how they appear in the header and footer.",
    fields: [
      { type: "text", key: "name", label: "Studio name" },
      { type: "text", key: "tagline", label: "Tagline", help: "Shown under the name in the header." },
      { type: "media", key: "logo", label: "Logo", accept: "image", help: "A transparent PNG works best. Leave empty to use the built-in logo." },
      { type: "toggle", key: "invertLogoOnDark", label: "Turn the logo white over photos", help: "For dark logos on dark imagery." },
      { type: "toggle", key: "showWordmark", label: "Show the studio name next to the logo" },
    ],
  },
  {
    id: "theme",
    label: "Look & feel",
    group: "Site",
    path: "theme",
    preview: "/",
    description: "Colours and typography across the whole site.",
    fields: [
      { type: "themePreset", key: "preset", label: "Colour preset" },
      { type: "color", key: "paper", label: "Background" },
      { type: "color", key: "ink", label: "Text & accents" },
      { type: "color", key: "muted", label: "Secondary text" },
      { type: "color", key: "surface", label: "Panels" },
      {
        type: "select",
        key: "displayFont",
        label: "Heading typeface",
        options: [
          { value: "instrument", label: "Instrument Serif — editorial" },
          { value: "cormorant", label: "Cormorant Garamond — classic" },
          { value: "geist", label: "Geist — modern sans" },
        ],
      },
    ],
  },
  {
    id: "seo",
    label: "Search & sharing",
    group: "Site",
    path: "seo",
    description: "How the site appears on Google and when shared on WhatsApp or social media.",
    fields: [
      { type: "text", key: "title", label: "Site title" },
      { type: "textarea", key: "description", label: "Description", rows: 3 },
      { type: "text", key: "keywords", label: "Keywords", help: "Comma separated." },
      { type: "media", key: "ogImage", label: "Share image", accept: "image", help: "1200 × 630 works best." },
      { type: "text", key: "siteUrl", label: "Website address", placeholder: "https://www.throughmyiris.in", help: "Used for sitemap and share links." },
    ],
  },
  {
    id: "contact",
    label: "Contact details",
    group: "Site",
    path: "contact",
    preview: "/contact",
    description: "Phone numbers, email and social links shown across the site.",
    fields: [
      { type: "text", key: "phone", label: "Phone" },
      { type: "text", key: "whatsapp", label: "WhatsApp number", help: "Digits only, with country code — e.g. 919876543210." },
      { type: "text", key: "email", label: "Email" },
      { type: "text", key: "instagram", label: "Instagram URL" },
      { type: "text", key: "facebook", label: "Facebook URL" },
      { type: "text", key: "youtube", label: "YouTube URL" },
      { type: "text", key: "address", label: "Location / address" },
      { type: "text", key: "hours", label: "Working hours" },
      { type: "text", key: "mapUrl", label: "Google Maps link" },
    ],
  },
  {
    id: "nav",
    label: "Navigation",
    group: "Site",
    path: "nav",
    description: "Menu labels.",
    fields: [
      { type: "text", key: "home", label: "Home" },
      { type: "text", key: "gallery", label: "Gallery" },
      { type: "text", key: "about", label: "About" },
      { type: "text", key: "testimonials", label: "Testimonials" },
      { type: "text", key: "contact", label: "Contact" },
      { type: "text", key: "cta", label: "Header button" },
    ],
  },
  {
    id: "home",
    label: "Home",
    group: "Pages",
    path: "home",
    preview: "/",
    description: "The first impression — hero, story, flowing reel and more.",
    fields: [
      {
        type: "group",
        key: "hero",
        label: "Hero",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "textarea", key: "subtitle", label: "Sub-headline", rows: 2 },
          { type: "link", key: "primaryCta", label: "Slider", help: "Shown as \"Slide to …\" on a glass slider; sliding it opens the link. Use a page path like /gallery or a full URL." },
          { type: "link", key: "secondaryCta", label: "Corner link", help: "A small link in the hero's corner (under the slider on phones). Use a page path like /contact or a full URL." },
          { type: "mediaList", key: "media", label: "Hero images / videos", accept: "any", help: "They crossfade as a slideshow. Leave empty to use featured gallery photos." },
          { type: "number", key: "overlay", label: "Darken images", min: 0, max: 80, step: 5, suffix: "%" },
        ],
      },
      {
        type: "group",
        key: "statement",
        label: "Statement",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "textarea", key: "text", label: "Statement", rows: 4 },
          { type: "text", key: "signature", label: "Signature" },
        ],
      },
      {
        type: "group",
        key: "flow",
        label: "Flowing reel",
        help: "The endlessly moving strip of photos.",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "text", key: "subtitle", label: "Sub-headline" },
          { type: "link", key: "cta", label: "Link", help: linkHelp },
          {
            type: "select",
            key: "source",
            label: "Photos to show",
            options: [
              { value: "featured", label: "Gallery photos marked ★ featured" },
              { value: "latest", label: "Latest gallery photos" },
              { value: "custom", label: "Hand-picked (below)" },
            ],
          },
          { type: "mediaList", key: "images", label: "Hand-picked photos", accept: "image" },
        ],
      },
      {
        type: "group",
        key: "services",
        label: "Services",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "text", key: "subtitle", label: "Sub-headline" },
          {
            type: "list",
            key: "items",
            label: "Services",
            itemLabel: "service",
            itemTitleKey: "title",
            fields: [
              { type: "text", key: "title", label: "Title" },
              { type: "textarea", key: "description", label: "Description", rows: 2 },
              { type: "media", key: "image", label: "Image", accept: "image" },
              { type: "text", key: "href", label: "Link", help: linkHelp },
            ],
          },
        ],
      },
      {
        type: "group",
        key: "stats",
        label: "Numbers",
        fields: [
          {
            type: "list",
            key: "items",
            label: "Figures",
            itemLabel: "figure",
            itemTitleKey: "label",
            fields: [
              { type: "text", key: "value", label: "Value", placeholder: "250+" },
              { type: "text", key: "label", label: "Label" },
            ],
          },
        ],
      },
      {
        type: "group",
        key: "about",
        label: "About teaser",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "textarea", key: "text", label: "Text", rows: 3 },
          { type: "media", key: "image", label: "Image", accept: "image" },
          { type: "link", key: "cta", label: "Link", help: linkHelp },
        ],
      },
      {
        type: "group",
        key: "testimonials",
        label: "Testimonials teaser",
        help: "Shows testimonials marked as featured.",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "link", key: "cta", label: "Link", help: linkHelp },
        ],
      },
      {
        type: "group",
        key: "cta",
        label: "Closing call to action",
        fields: [
          { type: "text", key: "title", label: "Headline" },
          { type: "textarea", key: "text", label: "Text", rows: 2 },
          { type: "link", key: "button", label: "Button", help: linkHelp },
          { type: "media", key: "image", label: "Background image", accept: "image" },
        ],
      },
    ],
  },
  {
    id: "gallery",
    label: "Gallery page",
    group: "Pages",
    path: "gallery",
    preview: "/gallery",
    description: "Headline and behaviour of the infinite gallery. Manage photos under Gallery.",
    fields: [
      { type: "text", key: "eyebrow", label: "Small heading" },
      { type: "text", key: "title", label: "Headline" },
      { type: "textarea", key: "intro", label: "Intro", rows: 2 },
      { type: "text", key: "allLabel", label: "\"All\" filter label" },
      { type: "toggle", key: "infinite", label: "Infinite flow", help: "When visitors reach the end, the collection starts flowing again." },
      { type: "toggle", key: "showCaptions", label: "Show captions in the viewer" },
      {
        type: "select",
        key: "sort",
        label: "Order",
        options: [
          { value: "newest", label: "Newest first" },
          { value: "oldest", label: "Oldest first" },
          { value: "name", label: "By file name" },
        ],
      },
      { type: "number", key: "pageSize", label: "Photos per load", min: 12, max: 60, step: 6 },
    ],
  },
  {
    id: "about",
    label: "About page",
    group: "Pages",
    path: "about",
    preview: "/about",
    description: "Founder & partner, story and values.",
    fields: [
      {
        type: "group",
        key: "hero",
        label: "Intro",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "textarea", key: "text", label: "Text", rows: 3 },
          { type: "media", key: "image", label: "Image", accept: "image" },
        ],
      },
      { type: "text", key: "peopleTitle", label: "People section heading" },
      {
        type: "list",
        key: "people",
        label: "Founder & partners",
        itemLabel: "person",
        itemTitleKey: "name",
        fields: [
          { type: "text", key: "name", label: "Name" },
          { type: "text", key: "role", label: "Role" },
          { type: "textarea", key: "bio", label: "Bio", rows: 4 },
          { type: "media", key: "photo", label: "Portrait", accept: "image" },
          { type: "text", key: "instagram", label: "Instagram URL" },
        ],
      },
      {
        type: "group",
        key: "story",
        label: "Story",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "textarea", key: "text", label: "Text", rows: 6, help: "Leave a blank line between paragraphs." },
          { type: "mediaList", key: "images", label: "Images", accept: "image" },
        ],
      },
      {
        type: "group",
        key: "values",
        label: "Values",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          {
            type: "list",
            key: "items",
            label: "Values",
            itemLabel: "value",
            itemTitleKey: "title",
            fields: [
              { type: "text", key: "title", label: "Title" },
              { type: "textarea", key: "text", label: "Text", rows: 2 },
            ],
          },
        ],
      },
      { type: "toggle", key: "showTeam", label: "Show the team section" },
      {
        type: "group",
        key: "cta",
        label: "Closing call to action",
        fields: [
          { type: "text", key: "title", label: "Headline" },
          { type: "text", key: "text", label: "Text" },
          { type: "link", key: "button", label: "Button", help: linkHelp },
        ],
      },
    ],
  },
  {
    id: "testimonials",
    label: "Testimonials",
    group: "Pages",
    path: "testimonials",
    preview: "/testimonials",
    description: "Client stories — quotes, photos and testimonial videos.",
    fields: [
      {
        type: "group",
        key: "hero",
        label: "Intro",
        fields: [
          { type: "text", key: "eyebrow", label: "Small heading" },
          { type: "text", key: "title", label: "Headline" },
          { type: "textarea", key: "text", label: "Text", rows: 2 },
        ],
      },
      { type: "text", key: "videosTitle", label: "Videos heading" },
      { type: "text", key: "videosSubtitle", label: "Videos sub-heading" },
      { type: "text", key: "quotesTitle", label: "Quotes heading" },
      {
        type: "list",
        key: "items",
        label: "Testimonials",
        itemLabel: "testimonial",
        itemTitleKey: "name",
        fields: [
          { type: "text", key: "name", label: "Name(s)" },
          { type: "text", key: "event", label: "Event" },
          { type: "text", key: "location", label: "Location" },
          { type: "text", key: "date", label: "Date / year" },
          { type: "textarea", key: "quote", label: "Quote", rows: 4 },
          { type: "media", key: "photo", label: "Photo", accept: "image" },
          { type: "media", key: "video", label: "Testimonial video (upload)", accept: "video" },
          { type: "text", key: "videoUrl", label: "…or YouTube / Vimeo link" },
          { type: "toggle", key: "featured", label: "Feature on the home page" },
        ],
      },
      { type: "toggle", key: "showTeam", label: "Show the team section" },
    ],
  },
  {
    id: "team",
    label: "Team",
    group: "Pages",
    path: "team",
    preview: "/about",
    description: "The team overview shown on the About and Testimonials pages.",
    fields: [
      { type: "text", key: "eyebrow", label: "Small heading" },
      { type: "text", key: "title", label: "Headline" },
      { type: "text", key: "subtitle", label: "Sub-headline" },
      {
        type: "list",
        key: "members",
        label: "Members",
        itemLabel: "member",
        itemTitleKey: "name",
        fields: [
          { type: "text", key: "name", label: "Name" },
          { type: "text", key: "role", label: "Role" },
          { type: "media", key: "photo", label: "Photo", accept: "image" },
        ],
      },
    ],
  },
  {
    id: "contactPage",
    label: "Contact page",
    group: "Pages",
    path: "contactPage",
    preview: "/contact",
    description: "The enquiry form and its wording.",
    fields: [
      { type: "text", key: "eyebrow", label: "Small heading" },
      { type: "text", key: "title", label: "Headline" },
      { type: "textarea", key: "text", label: "Text", rows: 3 },
      { type: "media", key: "image", label: "Image", accept: "image" },
      { type: "text", key: "formTitle", label: "Form heading" },
      { type: "tags", key: "eventTypes", label: "Event types", help: "Options in the event-type menu." },
      { type: "text", key: "submitLabel", label: "Submit button" },
      { type: "text", key: "successTitle", label: "Thank-you heading" },
      { type: "textarea", key: "successText", label: "Thank-you message", rows: 2 },
      { type: "text", key: "privacyNote", label: "Privacy note" },
    ],
  },
  {
    id: "footer",
    label: "Footer",
    group: "Site",
    path: "footer",
    preview: "/",
    description: "Bottom of every page.",
    fields: [
      { type: "text", key: "headline", label: "Headline" },
      { type: "text", key: "text", label: "Text" },
      { type: "text", key: "copyright", label: "Copyright line" },
    ],
  },
];

export const mediaUrl = (id: string) => `${PHOTOS_URL}/${encodeURIComponent(id)}`;
