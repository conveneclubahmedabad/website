# Convene Club

Website and event manager for Convene Club, Ahmedabad — https://conveneclubahmedabad.in

```bash
npm ci
npm run dev        # http://localhost:3000
```

## Deploy on Vercel

1. **Import** the GitHub repo in Vercel (Framework: Next.js, all build settings default, production branch `main`).
2. **Blob storage** — Project → Storage → Create → **Blob**, access **Private**, region Mumbai (`bom1`) if offered. Connect it to the project for Production and Preview. This adds `BLOB_READ_WRITE_TOKEN` automatically.
   - `vercel.json` runs server code in `bom1`. If the Blob store is in another region, change `regions` there to match.
3. **Environment variables** — Project → Settings → Environment Variables (Production). See `.env.example`.

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | `https://conveneclubahmedabad.in` |
   | `CONVENE_ORIGIN` | `https://conveneclubahmedabad.in` |
   | `CONVENE_SESSION_SECRET` | output of `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` |
   | `CONVENE_ADMIN_USERNAME` | printed by `npm run manager:hash` |
   | `CONVENE_ADMIN_PASSWORD_HASH` | printed by `npm run manager:hash` (only a salted scrypt hash, never the password) |
   | `BLOB_READ_WRITE_TOKEN` | added automatically by step 2 |

4. **Domain** — Project → Settings → Domains: add `conveneclubahmedabad.in` and `www.conveneclubahmedabad.in`, and set `www` to redirect to the apex domain (the event manager only accepts requests from `CONVENE_ORIGIN`). Create the DNS records Vercel shows at your registrar.
5. **Redeploy** after the variables and domain are set (`NEXT_PUBLIC_SITE_URL` is read at build time).
6. **Check** `/robots.txt`, `/sitemap.xml` and `/llms.txt` use the real domain, then sign in at `/admin` and edit an event.
7. **Search** — add the domain to Google Search Console and submit `https://conveneclubahmedabad.in/sitemap.xml`.

Optional: verify the Blob store from your machine with `vercel env pull .env.local` and `node --env-file=.env.local scripts/check-blob.mjs`. It writes and deletes a few test files under `__check/` only.

The event manager does not work on `*.vercel.app` preview URLs, because they don't match `CONVENE_ORIGIN`. That is expected.

## Event manager

Open `/admin`. Each event has a title, date, optional start/end time, venue, address, map link (Google Maps share link), "Who can attend" badge (e.g. "Open to Nirma alumni"), optional registration link (no link = no Register button), description, and up to three photos. Large photos are resized in the browser before upload; the server re-encodes every photo as WebP. Events are grouped into Upcoming, Past and Archived.

- **Archive** hides an event from the public site; it stays editable. **Unarchive** publishes it again.
- **Delete permanently** erases the event and its photos after confirmation. It cannot be undone.
- Every save, archive, unarchive or delete refreshes the public page, `sitemap.xml` and `llms.txt` immediately.
- If two managers edit the same event at once, the second save is rejected with a "changed" message instead of overwriting.

**Manager accounts**

- Production: `npm run manager:hash` prints `CONVENE_ADMIN_USERNAME` / `CONVENE_ADMIN_PASSWORD_HASH` for Vercel. To change the password, run it again, replace the variable and redeploy.
- Local development: `npm run manager:add` writes `.convene-data/users.json` (git-ignored). Also set `CONVENE_SESSION_SECRET` and `CONVENE_ORIGIN=http://localhost:3000` in `.env.local`.

## Storage

`lib/storage.ts` stores events and photos:

- **Vercel Blob (private)** whenever `BLOB_READ_WRITE_TOKEN` is set. Event records are `events/<id>/event.json`; each photo gets a unique file name, so cached copies are never stale. Photos are served through `/event-images/<id>/<index>?v=<updatedAt>`, never by direct Blob URL.
- **Local files** in `.convene-data/` (or `CONVENE_DATA_DIR`) otherwise. Set `CONVENE_STORAGE=fs` to force local files when a Blob token is present (for example after `vercel env pull`), so local testing never touches production data.

## SEO and crawling

`NEXT_PUBLIC_SITE_URL` drives canonical URLs, Open Graph/Twitter cards, JSON-LD, `robots.txt`, `sitemap.xml` and `llms.txt`. The landing page is prerendered with published events, refreshed hourly and immediately after every manager change.

Generated routes: `/robots.txt` (blocks `/admin`), `/sitemap.xml` (with image entries), `/llms.txt` (plain-text summary for AI agents), `/manifest.webmanifest`, `/opengraph-image.jpg`, `/twitter-image.jpg`, `/icon.png`, `/apple-icon.png`.

Site name, description, city, membership note and social links live in `lib/site.ts`.

## Website assets

Logos: `public/logo-mark-dark.png` (star mark) and `public/logo-full-dark.png` (full "Convene Club · Ahmedabad" logo) are transparent, reversed versions of the club artwork for the dark site: navy is shown as white, blue and orange are unchanged. Favicons, app icons and the share image use the same reversed logo on the site background `#100d18`. The three illustrations in `public/` were made with ImageGen and are labeled as illustrations on the site.

The hero uses a CSS scroll-driven scene (Convene Club → Where Ideas Meet → Opportunities & Innovation) with the locally edited React Bits `ParticleText.jsx`. Titles are server-rendered; the particle canvas loads after the page is idle and is skipped when reduced motion is preferred.

To run a production build while `npm run dev` is open, use a separate output directory: `CONVENE_BUILD_DIST_DIR=.next-build npm run build`.
