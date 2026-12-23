# Through My Iris website: accounts, setup and decisions

Through My Iris is a photography studio (weddings, pre-wedding, portraits, celebrations). This
document says where each part of its website lives, which account owns it, how the parts connect,
and why it was set up this way. Read it before changing hosting, accounts or storage.

Live site: **https://www.throughmyiris.com** · Admin: **https://www.throughmyiris.com/admin**

## Accounts at a glance

This repo is **public**, so personal account addresses are not written here. The exact account for each
part is in **`ACCOUNTS (private).md`** inside the site's Google Drive folder. Ask the studio for access.

| Part | Service | Account | Notes |
|---|---|---|---|
| Domain `throughmyiris.com` | GoDaddy | Studio account | The only part on the studio's own account |
| Hosting | Vercel, **Hobby (free) plan** | Personal account (Anirudh) | Project `throughmyiris-website` |
| Code / version control | GitHub, **public** repo [`throughmyiris-ani/throughmyiris-website`](https://github.com/throughmyiris-ani/throughmyiris-website) | Personal account (Anirudh) | Akilesh ([Aki-563](https://github.com/Aki-563)) is a collaborator and pushes the code |
| Storage: photos, page text, enquiries | Google Drive | Personal account (Anirudh) | Folder **"Through My Iris — Website"** |
| Google sign-in for Drive (OAuth app) | Google Cloud, app `throughmyiris-website` | Personal account (Anirudh) | Published app; keys are in Vercel's environment variables |
| Enquiry emails (sender) | Gmail | Studio Gmail, with a **backup** personal Gmail | Set in Admin → Email notifications |

The studio's public email, shown on the site, is throughmyirisoffice@gmail.com.

An older repo, `throughmyirisoffice-maker/throughmyiris-website`, is no longer used.

## How the parts connect

```
Visitor ──► throughmyiris.com (GoDaddy DNS) ──► Vercel (Next.js site) ──► Google Drive (all content)
                                                  ▲
Developer ──► git push to GitHub main ────────────┘  (Vercel deploys every push automatically)
```

- **Domain → Vercel.** These are set in GoDaddy DNS:
  - `A  @  216.198.79.1`
  - `CNAME  www  1681e8d646393442.vercel-dns-017.com`

  `throughmyiris.com` redirects to `www.throughmyiris.com`, and Vercel renews the HTTPS certificate automatically.
- **GitHub → Vercel.** A push to `main` builds and goes live in 1–3 minutes. A failed build leaves the previous version online.
- **Vercel → Drive.** Vercel signs in to Google Drive with the keys in its environment variables (see [Settings](#settings-and-secrets)) and reads and writes everything in the Drive folder:

  ```
  Through My Iris — Website/
  ├── content.json      all page text & settings (edited in /admin)
  ├── notifications.json  email settings (app passwords encrypted)
  ├── Home carousel/    home page slideshow photos, in file-name order (1.jpg, 2.jpg…)
  ├── Gallery/<Category>/  one folder per gallery filter (Weddings, Portraits…)
  ├── Media/            other site images and videos
  └── Enquiries/        one file per contact-form message
  ```

- **Adding photos without the admin.** Upload a photo into a `Gallery/<Category>` folder in Drive and it appears on the site within about 5 minutes, or straight away with Admin → Google Drive → **Refresh from Drive**. A new folder becomes a new gallery filter once it holds a photo.
- **Enquiries.** Every contact-form message is saved to `Enquiries/` and shown in Admin → Enquiries. If email is switched on, an alert is also sent from the studio's Gmail to every address in Admin → Email notifications. If the main Gmail can't send, the backup Gmail sends instead. Senders use Gmail **app passwords** (16 letters, created at myaccount.google.com/apppasswords; they need 2-Step Verification on).

## Settings and secrets

Real values are **not** in this repo. They live in **Vercel → Project → Settings → Environment Variables**, and locally in `website/.env.local` (git-ignored).

| Variable | What it is |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First login for `/admin`. A password changed in the admin is stored, hashed, in Drive and takes over. |
| `AUTH_SECRET` | Signs admin logins and encrypts saved secrets. **Keep it the same locally and on Vercel**, or app passwords saved on one won't work on the other. |
| `SITE_URL` | `https://www.throughmyiris.com` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The Google Cloud OAuth app |
| `GOOGLE_REFRESH_TOKEN` | The long-lived Drive sign-in of the Drive account |
| `DRIVE_ROOT_FOLDER_ID` | The "Through My Iris — Website" folder |

To get fresh Google values, run the site locally (`npm run dev`), open `http://localhost:3000/admin#drive`, reconnect, and click **Show environment variables**. Google only allows that sign-in from `localhost` or `https`, not a network IP. Then update the values in Vercel and redeploy.

## Why it was set up this way

- **Mostly personal accounts (Anirudh's).** The studio's Gmail, throughmyirisoffice@gmail.com, has full storage, so it can't send or receive email. That blocked the verification codes Vercel and others send, so everything except the domain was created on Anirudh's personal account. The domain was already bought on the studio account.
- **Vercel Hobby.** It's free and runs the Next.js site with no changes. Cloudflare was considered and rejected: its free plan limits per-request CPU, and the site's caching and image resizing would have needed porting.
- **Google Drive as the database.** It's free, and the studio can add photos just by dropping them into Drive folders, with no extra service to pay for or learn.
- **GitHub, public repo.** Version control and history; Vercel deploys from it automatically. The repo is public because on Vercel's free Hobby plan, a **private** repo only deploys commits made by the Vercel account owner, and the code is pushed by a collaborator (Akilesh). With a public repo his commits deploy, at no cost. Nothing secret is in the repo: passwords and keys live in Vercel and Drive, and private account details are in Drive.
- **Gmail with a backup sender.** Emails come from the studio's own address, and a second Gmail takes over when the first fails (full storage is the usual cause).

## Known limits and things to watch

- **Storage.** Google's free 15 GB is shared between Gmail, Drive and Photos.
  - **The Drive account (Anirudh's):** the site's photos fill it. When it's full, photo uploads fail and the backup sender stops working.
  - **throughmyirisoffice@gmail.com:** full now, so until space is freed or upgraded, enquiry emails go out from the backup sender.
  - Check both at one.google.com/storage.
- **Vercel Hobby plan.** Vercel's terms say Hobby is for non-commercial use, and it has a monthly cap on image processing. If Vercel asks you to upgrade, or images stop resizing, move to Pro (about $20/month) or another host.
- **Google sign-in.** The OAuth app must stay **Published**; in "Testing", Google expires the Drive sign-in after 7 days. If Drive stops working, reconnect as described in [Settings and secrets](#settings-and-secrets).
- **`.env.vercel`.** If this file exists on the developer's laptop, it holds the live secrets. Never commit it; it is git-ignored.

## For developers

See the main [README](../README.md) for the stack, scripts and admin features. Useful code:
- Drive and local storage: `src/lib/store/`
- Content and folder logic: `src/lib/cms.ts`
- Cached reads for the public pages: `src/lib/data.ts`
- Email: `src/lib/notify.ts`, `src/lib/mail-settings.ts`
- The admin's Drive connection: `src/components/admin/DriveSettings.tsx`, `src/app/api/admin/drive/`

Test with `npm run build && npm test`. Commits are authored by Akilesh Palanisamy.
