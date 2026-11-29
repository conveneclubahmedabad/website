# Convene Club

Run `npm ci` and `npm run dev`, then open [the local website](http://localhost:3000). The December 5, 2026 meetup is included. Website artwork is labeled as illustration.

## Event manager

1. Add `CONVENE_SESSION_SECRET=<random 32-byte base64url secret>` to the ignored `.env.local` file. Generate the secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` and paste it into the file. The secret signs eight-hour manager sessions.
2. Start the app, then run `npm run manager:add` in an interactive terminal. Enter a username and password when prompted. Password input is hidden. Use this command again to add managers or reset one.
3. Open [Event manager](http://localhost:3000/admin) and sign in. The manager list groups all upcoming and past events chronologically. Expand an event to edit its title, date, description, or images. Existing images stay in place unless explicitly removed. Add an event using the form below the list. Archive hides it from the public page while keeping it in the manager; restore publishes it again. Permanently delete is available for archived events only, requires confirmation, and removes the event record and its uploaded images. A small private tombstone prevents the built-in December meetup from reappearing after permanent deletion.

For a different port or host, set `CONVENE_ORIGIN` to the exact origin visitors use (default `http://localhost:3000`). Non-loopback manager access requires an HTTPS origin. Manager records live in `.convene-data/users.json` as salted scrypt hashes. Never commit that file or your session secret.

Published event data and normalized images are stored in `.convene-data/events/`. Back up this directory or set `CONVENE_DATA_DIR` to a persistent, writable directory outside the public web root. Run on a Node.js host with durable storage if you use this beyond the local preview.

## Website assets

The official JPG supplied in `public/logo.jpg` is preserved as uploaded. Its mark is isolated as a transparent PNG in `public/convene-logo.png` for navigation and metadata, with a compact derived favicon at `app/icon.png`.

The three illustrations in `public/` were made with built-in ImageGen. The prompts depicted a founder presenting to students, a student pitching a prototype, and a founder mentoring a student one-on-one in a charcoal, lavender, and mint risograph style.

The hero uses the square-to-fullscreen CSS scroll scene and the locally edited React Bits `ParticleText.jsx` component for both titles. The title text is server-rendered; the canvas code is split into a deferred client chunk, skipped when reduced motion is preferred, and only the currently visible title gets a canvas. Hover moves nearby particles without replaying the intro. The hero artwork is intentionally dimmed beneath the dots for contrast. Event and activity cards use a shared, fixed-scale rise/fade reveal; their server-rendered content stays visible when motion is reduced or the browser lacks IntersectionObserver. Events, including their registration link and file-backed data, are read and rendered by the server.

To run a production build while the development preview is open, use a separate Next output directory to avoid concurrent writes: in PowerShell, `$env:CONVENE_BUILD_DIST_DIR = '.next-build'; npm run build`; in macOS/Linux, `CONVENE_BUILD_DIST_DIR=.next-build npm run build`. Leave this variable unset for normal development and builds.
