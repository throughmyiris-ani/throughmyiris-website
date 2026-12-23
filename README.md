# Through My Iris — Photography website

A minimal, editorial portfolio site with an **infinite gallery**, **About**, **Testimonials (with video)**, **Contact/enquiry form**, and a hidden **`/admin`** where every text, image, video, colour and link can be changed. **Google Drive is the database**: content, photos, videos and enquiries all live in a Drive folder. Photos dropped straight into the Drive *Gallery* folder appear on the site automatically.

> **Accounts, hosting and why it is set up this way:** see [docs/HANDOVER.md](docs/HANDOVER.md).

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, Cache Components, Partial Prefetching), React 19, TypeScript |
| Styling | Tailwind CSS v4; Instrument Serif + Geist via `next/font` (self-hosted, zero layout shift) |
| Motion | Lenis smooth scroll, Motion (`LazyMotion`), CSS-only marquee & hero animations |
| Images | `next/image` → AVIF/WebP, responsive `srcset`, 30-day optimiser cache |
| Data | Google Drive REST API v3 (no SDK); local file store fallback for development |
| Auth | `jose` JWT in an httpOnly cookie, scrypt-hashed password, rate-limited login, `proxy.ts` gate |
| Tests | Playwright (Chrome, Android Chrome, iPhone Safari, iPad Safari) + Lighthouse |

## Quick start (demo mode, no Google account needed)

```bash
npm install
cp .env.example .env.local     # set ADMIN_EMAIL, ADMIN_PASSWORD, AUTH_SECRET
npm run seed                   # optional: demo photos & content into .data/
npm run dev                    # http://localhost:3000  ·  admin: http://localhost:3000/admin
```

Without Google credentials everything is stored in `.data/` on disk. The admin overview shows which mode you're in.

## Connecting Google Drive

Everything is done from **Admin → Google Drive** (`/admin#drive`):

1. **Google app keys (one time).** In [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), signed in with the studio's Google account:
   - Create a project and **Enable** the Google Drive API.
   - Under **Google Auth platform**, fill in the app name, add the studio account as a user, and **Publish app**. While the app is in *Testing*, Google expires the sign-in after 7 days. An unverified app is fine for the studio's own account: click **Advanced → Continue** on the warning screen.
   - Under **Clients → Create client → Web application**, add the redirect URI that the admin page shows, `http://localhost:3000/api/admin/drive/callback` locally, plus the same path on the live domain.
   - Paste the **Client ID** and **Client secret** into step 1 of the admin page. They are saved encrypted on the server. You can also set them as `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
2. **Connect Google Drive.** Pick the studio's account and allow Drive access. The site creates its folder in that Drive, with one folder in `Gallery/` for every gallery filter.
3. **Copy to Google Drive.** Uploads everything the site already holds (photos, page images, text, enquiries). Running it again only copies what's new.

The connection is saved encrypted in `.data/drive-connection.json`, using a key derived from `AUTH_SECRET`. Hosts with a read-only disk, such as Vercel, can't keep that file. For those, use **Show environment variables** at the bottom of the panel and add the four values (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `DRIVE_ROOT_FOLDER_ID`) to the host. Environment variables always take priority over the admin connection. `npm run drive:auth` still works as a terminal alternative.

```
Through My Iris — Website/
├── content.json         all site text & settings (edited from /admin)
├── auth.json            admin login (hashed), once changed in Admin → Login & security
├── Gallery/
│   ├── Weddings/        ← each sub-folder is a gallery category
│   ├── Portraits/
│   └── …
├── Media/               hero slides, portraits, testimonial videos…
└── Enquiries/           one file per contact-form submission
```

To pre-fill a brand-new Drive with the demo, run `npm run seed` while the Drive keys are set. To reuse an existing folder, set `DRIVE_ROOT_FOLDER_ID`.

**Adding photos straight from Drive:** upload JPG, PNG or WebP files into a sub-folder of `Gallery/`; a new sub-folder creates a new category. They appear on the site within about 5 minutes. Uploading through `/admin` makes them appear instantly.

Deleting anything from the admin moves it to Drive's **trash**, so it can be restored for 30 days.

## Deploying (Vercel recommended)

1. Push this folder to GitHub, then import it at [vercel.com/new](https://vercel.com/new).
2. Add the environment variables from `.env.example`: `ADMIN_*`, `AUTH_SECRET`, the three `GOOGLE_*` keys, and `SITE_URL`.
3. Deploy. In **Admin → Search & sharing**, set the website address.

The site also runs on any Node host (`npm run build && npm start`). Local demo storage (`.data/`) is for development only, so production needs the Drive keys.

Optional: set `RESEND_API_KEY` and `NOTIFY_EMAIL` to receive an email for every enquiry. Enquiries are always saved to Drive and shown in the admin either way.

## Using the admin (`/admin`)

There is no link to the admin on the public site; type `/admin` after the address.

- **Gallery:**
  - Drag photos and videos in, and create, rename or delete categories.
  - Add captions and move items between categories.
  - ★ *Feature* photos for the home-page reel, and bulk-select to feature, move or delete.
  - Large photos are resized to 3200px in the browser before upload, which strips GPS data and makes uploads and pages much faster. Untick **Optimise** to upload originals.
- **Media library:** images and videos used around the site.
- **Enquiries:** an inbox with reply-by-email, WhatsApp and call shortcuts, plus archive.
- **Pages:** Home, Gallery page, About, Testimonials (quotes, photos, uploaded or YouTube/Vimeo videos), Team, Contact page.
- **Site:** Brand and logo, Look & feel (colour presets: Monochrome, Ivory, Warm beige, Noir, or custom colours; three heading typefaces), Search & sharing, Contact details, Navigation, Footer, Login & security.

Changes are published with the **Publish** button (or ⌘/Ctrl + S) and go live immediately.

## Scripts

| | |
|---|---|
| `npm run dev` / `build` / `start` | Develop / build / serve |
| `npm run seed [-- --reset]` | Demo content (`--reset` wipes local `.data/`) |
| `npm run drive:auth` | Get a Google refresh token |
| `npm run brand [path/to/logo.jpg]` | Rebuild the transparent logo, icons and OG image from a logo file |
| `npm run typecheck` / `lint` | Static checks |
| `npm run build && npm test` | Playwright end-to-end tests (production build, isolated test data) |

## Notes

- **Photo formats:** JPG, PNG, WebP, AVIF and GIF. When uploading from an iPhone, iOS converts photos to JPG automatically. **HEIC** files copied to a computer need exporting as JPG first.
- **Videos:** MP4, WebM and MOV are streamed from Drive with seeking support. For long or numerous testimonial films, a YouTube/Vimeo link is lighter on bandwidth.
- **Caching:** public pages are static and re-check Drive every 5 minutes. Admin edits refresh them instantly.
- **Security:**
  - The media route serves only files inside `Gallery/` and `Media/`.
  - Admin routes are checked in `proxy.ts` *and* again in every action and API.
  - Login is rate-limited, and the contact form uses a honeypot plus rate limiting.
