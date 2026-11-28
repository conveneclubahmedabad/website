# Convene Club

Run `npm ci` and `npm run dev`, then open [the local website](http://localhost:3000). The December 5, 2026 meetup is included. Website artwork is labeled as illustration.

## Event manager

1. Add `CONVENE_SESSION_SECRET=<random 32-byte base64url secret>` to the ignored `.env.local` file. Generate the secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` and paste it into the file. The secret signs eight-hour manager sessions.
2. Start the app, then run `npm run manager:add` in an interactive terminal. Enter a username and password when prompted. Password input is hidden. Use this command again to add managers or reset one.
3. Open [Event manager](http://localhost:3000/admin) and sign in.

Each event has a title, date, optional start/end time, venue, address, map link (Google Maps share link), "Who can attend" badge (e.g. "Open to Nirma alumni"), optional registration link (no link = no Register button), description, and up to three images. Events are grouped into Upcoming, Past and Archived.

- **Archive** hides an event from the public site; it stays editable in the manager. **Unarchive** publishes it again.
- **Delete permanently** erases the event and its images after confirmation. It cannot be undone.
- Every save, archive, unarchive or delete refreshes the public page, `sitemap.xml` and `llms.txt` immediately.

Manager accounts live only on the server in `.convene-data/users.json` (never committed). On a new server, run `npm run manager:add` there to create the account.

For a different port or host, set `CONVENE_ORIGIN` to the exact origin visitors use (default `http://localhost:3000`). Non-loopback manager access requires an HTTPS origin. Manager records live in `.convene-data/users.json` as salted scrypt hashes. Never commit that file or your session secret.

Published event data and normalized images are stored in `.convene-data/events/`. Back up this directory or set `CONVENE_DATA_DIR` to a persistent, writable directory outside the public web root. Run on a Node.js host with durable storage if you use this beyond the local preview.

## Website assets

The official JPG supplied in `public/logo.jpg` is preserved as uploaded. Its mark is isolated as a transparent PNG in `public/convene-logo.png` for navigation and metadata, with a compact derived favicon at `app/icon.png`.

The three illustrations in `public/` were made with built-in ImageGen. The prompts depicted a founder presenting to students, a student pitching a prototype, and a founder mentoring a student one-on-one in a charcoal, lavender, and mint risograph style.

The hero uses the square-to-fullscreen CSS scroll scene and the locally edited React Bits `ParticleText.jsx` component for both titles. The title text is server-rendered; the canvas code is split into a deferred client chunk, skipped when reduced motion is preferred, and only the currently visible title gets a canvas. Hover moves nearby particles without replaying the intro. The hero artwork is intentionally dimmed beneath the dots for contrast. Event and activity cards use a shared, fixed-scale rise/fade reveal; their server-rendered content stays visible when motion is reduced or the browser lacks IntersectionObserver. Events, including their registration link and file-backed data, are read and rendered by the server.

To run a production build while the development preview is open, use a separate Next output directory to avoid concurrent writes: in PowerShell, `$env:CONVENE_BUILD_DIST_DIR = '.next-build'; npm run build`; in macOS/Linux, `CONVENE_BUILD_DIST_DIR=.next-build npm run build`. Leave this variable unset for normal development and builds.

## Production, SEO and crawling

- Set `NEXT_PUBLIC_SITE_URL` (or `CONVENE_ORIGIN`) to the public HTTPS origin, for example `https://conveneclub.in`, **before `npm run build`**. It drives canonical URLs, Open Graph/Twitter cards, JSON-LD, `robots.txt`, `sitemap.xml` and `llms.txt`.
- Build on the host that holds the event data (or with the same `CONVENE_DATA_DIR`). The landing page is prerendered with the published events, refreshed hourly, and refreshed immediately whenever a manager saves, removes or restores an event.
- Generated routes: `/robots.txt` (blocks `/admin`), `/sitemap.xml` (with image entries), `/llms.txt` (plain-text summary for AI agents), `/manifest.webmanifest`, `/opengraph-image.jpg`, `/twitter-image.jpg`, `/icon.png`, `/apple-icon.png`.
- Site name, description, city, keywords and the registration link live in `lib/site.ts`.
