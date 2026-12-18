import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { Archive, ArchiveRestore, CalendarDays, Clock, ExternalLink, LogOut, MapPin, Plus, Trash2, Users } from "lucide-react";
import { adminSetupStatus, hasManagerAccounts, isManager } from "@/lib/club-admin";
import { eventDate, eventImageUrl, eventTimeRange, listEvents, type ClubEvent } from "@/lib/club-events";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { storageReady } from "@/lib/storage";
import { AdminImageInput } from "@/components/AdminImageInput";
import { Wordmark } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "Event manager | Convene Club",
  robots: { index: false, follow: false },
};

const statuses: Record<string, { text: string; tone?: "error" }> = {
  login: { text: "Username or password didn’t match. Try again.", tone: "error" },
  details: { text: "Check the title, date, description, venue, address and access note — one of them is missing or too long.", tone: "error" },
  time: { text: "Use a valid start time. An end time needs a start time and must be later than it.", tone: "error" },
  links: { text: "Map and registration links must be full https:// URLs.", tone: "error" },
  fee: { text: "Entry fee must be a whole number of rupees (0 for free).", tone: "error" },
  upload: { text: "Use still JPEG, PNG, or WebP photos (4 MB total at most), add alt text for each one, and keep at most three images.", tone: "error" },
  storage: { text: "The event could not be saved. Try again.", tone: "error" },
  stale: { text: "This event changed or no longer exists. The list below is up to date — try again.", tone: "error" },
  created: { text: "Event published." },
  saved: { text: "Event saved." },
  archived: { text: "Event archived. It is hidden from the public site." },
  unarchived: { text: "Event unarchived. It is visible on the public site again." },
  deleted: { text: "Event deleted permanently." },
};

const dateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

function ImageUploads() {
  return (
    <div className="club-admin-uploads">
      {[1, 2, 3].map((index) => (
        <div className="club-upload" key={index}>
          <AdminImageInput name={`image-${index}`} label={`Image ${index}`} />
          <label>Alt text for image {index}<input name={`alt-${index}`} maxLength={160} placeholder="Describe the photo" /></label>
        </div>
      ))}
    </div>
  );
}

function EventFields({ event }: { event?: ClubEvent }) {
  return (
    <div className="club-field-grid">
      <label className="club-field-wide">Title<input name="title" defaultValue={event?.title} required maxLength={100} placeholder="Convene Club Meetup" /></label>
      <label>Date<input name="date" type="date" defaultValue={event?.date} required /></label>
      <div className="club-field-pair">
        <label>Starts<input name="startTime" type="time" defaultValue={event?.startTime} /></label>
        <label>Ends<input name="endTime" type="time" defaultValue={event?.endTime} /></label>
      </div>
      <label>Venue<input name="venue" defaultValue={event?.venue} maxLength={120} placeholder="Nirma University" /></label>
      <label><span className="club-label">Address <span className="club-hint">optional</span></span><input name="address" defaultValue={event?.address} maxLength={200} placeholder="SG Highway, Ahmedabad" /></label>
      <label><span className="club-label">Map link <span className="club-hint">Google Maps share link</span></span>
        <input name="mapUrl" type="url" inputMode="url" defaultValue={event?.mapUrl} maxLength={500} pattern="https://.*" placeholder="https://maps.app.goo.gl/…" />
      </label>
      <label><span className="club-label">Who can attend <span className="club-hint">shown as a badge</span></span>
        <input name="access" defaultValue={event?.access} maxLength={80} placeholder="Open to Nirma alumni" />
      </label>
      <label><span className="club-label">Entry fee (₹) <span className="club-hint">0 = free</span></span>
        <input name="entryFee" type="number" inputMode="numeric" min={0} max={999999} step={1} defaultValue={event?.entryFee ?? 0} />
      </label>
      <label><span className="club-label">Speakers / hosts <span className="club-hint">optional, comma-separated</span></span>
        <input name="speakers" defaultValue={event?.speakers} maxLength={200} placeholder="Asha Patel, Rohan Shah" />
      </label>
      <label className="club-field-wide"><span className="club-label">Registration link <span className="club-hint">optional — leave blank to hide the Register button</span></span>
        <input name="registerUrl" type="url" inputMode="url" defaultValue={event?.registerUrl} maxLength={500} pattern="https://.*" placeholder="https://forms.gle/…" />
      </label>
      <label className="club-field-wide">Description<textarea name="description" defaultValue={event?.description} required maxLength={1200} rows={4} /></label>
    </div>
  );
}

function EventCard({ event, today }: { event: ClubEvent; today: string }) {
  const updatedAt = event.updatedAt ?? "";
  const date = eventDate(event.date);
  const time = eventTimeRange(event);
  const past = event.date < today;
  return (
    <details className="club-admin-event" id={`event-${event.id}`}>
      <summary>
        <span className="club-admin-date" aria-hidden="true"><span>{monthFormat.format(date)}</span><strong>{date.getUTCDate()}</strong></span>
        <span className="club-admin-event-main">
          <strong>{event.title}</strong>
          <span className="club-admin-meta">
            <span><CalendarDays aria-hidden="true" />{dateFormat.format(date)}</span>
            {time && <span><Clock aria-hidden="true" />{time}</span>}
            {event.venue && <span><MapPin aria-hidden="true" />{event.venue}</span>}
            {event.access && <span><Users aria-hidden="true" />{event.access}</span>}
          </span>
        </span>
        <span className={`club-pill${event.removed ? " club-pill--archived" : past ? " club-pill--past" : ""}`}>
          {event.removed ? "Archived" : past ? "Past" : "Upcoming"}
        </span>
      </summary>
      <div className="club-admin-event-body">
        <form className="club-admin-form club-admin-form--flat" action="/admin/manage?intent=edit" method="post" encType="multipart/form-data">
          <input type="hidden" name="id" value={event.id} />
          <input type="hidden" name="updatedAt" value={updatedAt} />
          <EventFields event={event} />
          <fieldset><legend>Current images</legend>
            {event.images.map((image, index) => (
              <label className="club-current-image" key={index}>
                <Image src={eventImageUrl(event, index)} alt={image.alt} width={80} height={80} unoptimized />
                <span>{image.alt}</span>
                <span><input type="checkbox" name={`remove-image-${index + 1}`} /> Remove</span>
              </label>
            ))}
            {!event.images.length && <p>No uploaded images. The site shows the club illustration instead.</p>}
          </fieldset>
          <fieldset><legend>Add images <span className="club-hint">up to three in total · JPEG, PNG or WebP · large photos are resized automatically</span></legend>
            <ImageUploads />
          </fieldset>
          <div className="club-admin-form-actions">
            <button type="submit" className="club-button">Save changes</button>
          </div>
        </form>
        <div className="club-admin-danger">
          <form action={`/admin/manage?intent=${event.removed ? "unarchive" : "archive"}`} method="post">
            <input type="hidden" name="id" value={event.id} />
            <input type="hidden" name="updatedAt" value={updatedAt} />
            {event.removed
              ? <button type="submit" className="club-admin-action"><ArchiveRestore aria-hidden="true" />Unarchive</button>
              : <ConfirmSubmit className="club-admin-action" message={`Archive “${event.title}”? It will be hidden from the public site. You can unarchive it any time.`}><Archive aria-hidden="true" />Archive</ConfirmSubmit>}
          </form>
          <form action="/admin/manage?intent=delete" method="post">
            <input type="hidden" name="id" value={event.id} />
            <input type="hidden" name="updatedAt" value={updatedAt} />
            <ConfirmSubmit className="club-admin-action club-admin-action--danger" message={`Delete “${event.title}” permanently? Its details and images will be erased. This cannot be undone.`}>
              <Trash2 aria-hidden="true" />Delete permanently
            </ConfirmSubmit>
          </form>
        </div>
      </div>
    </details>
  );
}

async function ManagerPanel({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const [manager, query] = await Promise.all([isManager(), searchParams]);
  const status = typeof query.status === "string" && Object.hasOwn(statuses, query.status) ? query.status : "";
  const message = statuses[status];

  const setupStatus = adminSetupStatus();
  if (setupStatus !== "ready") return <p className="club-admin-status club-admin-status--error" role="status">{({
    "secret-missing": "Manager sign-in needs a session secret. Add CONVENE_SESSION_SECRET to .env.local, then restart the server.",
    "secret-invalid": "The session secret must be a random base64url value with at least 32 bytes. Update CONVENE_SESSION_SECRET in .env.local, then restart the server.",
    "origin-invalid": "Manager sign-in needs a valid CONVENE_ORIGIN. Use the exact local origin or an HTTPS origin, then restart the server.",
  } as Record<string, string>)[setupStatus]}</p>;

  if (!await hasManagerAccounts()) return (
    <div className="club-admin-card" role="status">
      <h2>No manager accounts yet</h2>
      <p>On Vercel, run <code>npm run manager:hash</code> on your computer and add the printed <code>CONVENE_ADMIN_USERNAME</code> and <code>CONVENE_ADMIN_PASSWORD_HASH</code> environment variables, then redeploy.</p>
      <p>For local development, run <code>npm run manager:add</code> instead. It creates the private <code>.convene-data/users.json</code> file.</p>
    </div>
  );

  const banner = message && (
    <p className={`club-admin-status${message.tone === "error" ? " club-admin-status--error" : ""}`} role={message.tone === "error" ? "alert" : "status"}>
      {message.text}
      {!message.tone && status !== "deleted" && status !== "archived" && <> <Link href="/#events" prefetch={false}>View on site</Link></>}
    </p>
  );

  if (!manager) return (
    <div className="club-admin-login">
      {banner}
      <form className="club-admin-form" action="/admin/manage?intent=login" method="post">
        <h2>Sign in</h2>
        <label>Username<input name="username" autoComplete="username" required maxLength={64} autoCapitalize="none" spellCheck={false} /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
        <button type="submit" className="club-button">Sign in</button>
      </form>
    </div>
  );

  if (!storageReady()) return (
    <div className="club-admin-card" role="alert">
      <h2>Connect the Blob store</h2>
      <p>Events can’t be saved yet. In Vercel, open Storage, connect the private Blob store to this project for Production, then redeploy.</p>
    </div>
  );

  const events = await listEvents(true);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const published = events.filter((event) => !event.removed);
  const upcoming = published.filter((event) => event.date >= today);
  const past = published.filter((event) => event.date < today).reverse();
  const archived = events.filter((event) => event.removed);

  return (
    <>
      <div className="club-admin-toolbar">
        <div className="club-admin-stats" aria-label="Event counts">
          <span><strong>{upcoming.length}</strong> upcoming</span>
          <span><strong>{past.length}</strong> past</span>
          <span><strong>{archived.length}</strong> archived</span>
        </div>
        <form action="/admin/manage?intent=logout" method="post">
          <button type="submit" className="club-admin-action"><LogOut aria-hidden="true" />Sign out</button>
        </form>
      </div>
      {banner}

      <details className="club-admin-event club-admin-new" open={events.length === 0}>
        <summary><span className="club-admin-new-icon" aria-hidden="true"><Plus /></span><strong>Add an event</strong></summary>
        <form className="club-admin-form club-admin-form--flat" action="/admin/manage?intent=create" method="post" encType="multipart/form-data">
          <EventFields />
          <fieldset><legend>Images <span className="club-hint">optional · up to three · JPEG, PNG or WebP · large photos are resized automatically</span></legend>
            <ImageUploads />
          </fieldset>
          <div className="club-admin-form-actions">
            <button type="submit" className="club-button">Publish event</button>
          </div>
        </form>
      </details>

      {[
        { id: "upcoming", title: "Upcoming", list: upcoming, empty: "No upcoming events. Add one above." },
        { id: "past", title: "Past", list: past, empty: "No past events." },
        { id: "archived", title: "Archived", list: archived, empty: "Nothing archived. Archived events are hidden from the public site." },
      ].map((group) => (
        <section className="club-admin-group" aria-labelledby={`group-${group.id}`} key={group.id}>
          <h2 id={`group-${group.id}`}>{group.title} <span>{group.list.length}</span></h2>
          {group.list.length
            ? <div className="club-admin-events">{group.list.map((event) => <EventCard event={event} today={today} key={event.id} />)}</div>
            : <p className="club-admin-empty">{group.empty}</p>}
        </section>
      ))}
    </>
  );
}

export default function Admin({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="club-shell">
      <header className="club-wrap club-header">
        <Wordmark />
        <Link className="club-admin-viewsite" href="/" prefetch={false}>View site <ExternalLink aria-hidden="true" /></Link>
      </header>
      <main className="club-wrap club-admin">
        <h1>Event manager</h1>
        <Suspense fallback={<p role="status">Loading manager access…</p>}><ManagerPanel searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}
