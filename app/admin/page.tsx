import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { adminSetupStatus, hasManagerAccounts, isManager } from "@/lib/club-admin";
import { decemberMeetup, listEvents } from "@/lib/club-events";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";

export const metadata: Metadata = {
  title: "Event manager | Convene Club",
  robots: { index: false, follow: false },
};

const statuses: Record<string, string> = {
  login: "Username or password didn’t match. Try again.",
  details: "Enter a title, a valid event date, and a description within the field limits.",
  upload: "Use a still JPEG, PNG, or WebP up to 4 MB for each upload and add alt text for each image.",
  storage: "The event could not be saved. Try again.",
  saved: "Event saved.",
  stale: "This event changed or is no longer available. Reload it before saving.",
  removed: "Event removed from the public listing.",
  restored: "Event restored to the public listing.",
};

async function ManagerPanel({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const [manager, query] = await Promise.all([isManager(), searchParams]);
  const status = typeof query.status === "string" && Object.hasOwn(statuses, query.status) ? query.status : "";
  const message = statuses[status];

  const setupStatus = adminSetupStatus();
  if (setupStatus !== "ready") return <p role="status">{({
    "secret-missing": "Manager sign-in needs a session secret. Add CONVENE_SESSION_SECRET to .env.local, then restart the development server.",
    "secret-invalid": "The session secret must be a random base64url value with at least 32 bytes. Update CONVENE_SESSION_SECRET in .env.local, then restart the server.",
    "origin-invalid": "Manager sign-in needs a valid CONVENE_ORIGIN. Use the exact local origin or an HTTPS origin, then restart the server.",
  } as Record<string, string>)[setupStatus]}</p>;

  if (!await hasManagerAccounts()) return <div className="club-admin-setup" role="status">
    <h2>No manager accounts yet</h2>
    <p>Create the first account in an interactive terminal with <code>npm run manager:add</code>. It creates the private `.convene-data/users.json` file and prompts for a username and hidden password.</p>
    <p>After adding the session secret to `.env.local`, restart the local server once. Adding more accounts later takes effect immediately.</p>
  </div>;

  const events = manager ? await listEvents(true) : [];
  const eventTimes = events.map((event) => ({
    event,
    updatedAt: (event as typeof event & { updatedAt?: string }).updatedAt ?? "",
  }));
  return (
    <>
      {message && <p className="club-admin-status" role="status">{message}{status === "saved" && <> <Link href="/#events" prefetch={false}>View club events</Link></>}</p>}
      {manager ? (
        <>
          <form action="/admin/manage?intent=logout" method="post" className="club-logout">
            <button type="submit">Sign out</button>
          </form>
          <section aria-labelledby="manager-events">
            <h2 id="manager-events">Upcoming and past events</h2>
            <div className="club-admin-events">
              {eventTimes.map(({ event, updatedAt }) => (
                <details className="club-admin-event" key={event.id} open={event.id === decemberMeetup.id}>
                  <summary><strong>{event.title}{event.removed ? " · Removed" : ""}</strong><span>{event.date}</span></summary>
                  <form className="club-admin-form" action="/admin/manage?intent=edit" method="post" encType="multipart/form-data">
                    <input type="hidden" name="id" value={event.id} />
                    <input type="hidden" name="updatedAt" value={updatedAt} />
                    <label>Title<input name="title" defaultValue={event.title} required maxLength={100} /></label>
                    <label>Date<input name="date" type="date" defaultValue={event.date} required /></label>
                    <label>Description<textarea name="description" defaultValue={event.description} required maxLength={1200} rows={4} /></label>
                    <fieldset><legend>Current images</legend>
                      {event.images.map((image, index) => <label className="club-current-image" key={index}>
                        <Image src={`/event-images/${event.id}/${index}`} alt={image.alt} width={80} height={80} unoptimized />
                        <span>{image.alt}</span><span><input type="checkbox" name={`remove-image-${index + 1}`} /> Remove this image</span>
                      </label>)}
                      {!event.images.length && <p>No uploaded images for this event.</p>}
                    </fieldset>
                    <fieldset><legend>Replace or add images (optional)</legend>
                      <p>JPEG, PNG, or WebP up to 4 MB. Describe each image with alt text.</p>
                      {[1, 2, 3].map((index) => <div className="club-upload" key={index}>
                        <label>Image {index}<input type="file" name={`image-${index}`} accept="image/jpeg,image/png,image/webp" /></label>
                        <label>Alt text<input name={`alt-${index}`} maxLength={160} /></label>
                      </div>)}
                    </fieldset>
                    <button type="submit" className="club-button">Save event</button>
                  </form>
                  <form action={`/admin/manage?intent=${event.removed ? "restore" : "remove"}`} method="post" className="club-event-action">
                    <input type="hidden" name="id" value={event.id} />
                    <input type="hidden" name="updatedAt" value={updatedAt} />
                    {event.removed
                      ? <button type="submit" className="club-restore">Restore event</button>
                      : <ConfirmSubmit className="club-remove" message={`Remove “${event.title}” from the public event list? You can restore it later.`}>Remove from public listing</ConfirmSubmit>}
                  </form>
                </details>
              ))}
            </div>
          </section>
          <form className="club-admin-form" action="/admin/manage?intent=create" method="post" encType="multipart/form-data">
            <h2>Add an event</h2>
            <label>Title<input name="title" required maxLength={100} /></label>
            <label>Date<input name="date" type="date" required /></label>
            <label>Description<textarea name="description" required maxLength={1200} rows={4} /></label>
            <fieldset>
              <legend>Event images (optional)</legend>
              <p>Add up to three still JPEG, PNG, or WebP files, 4 MB each. Describe each image for visitors who use screen readers.</p>
              {[1, 2, 3].map((index) => (
                <div className="club-upload" key={index}>
                  <label>Image {index}<input type="file" name={`image-${index}`} accept="image/jpeg,image/png,image/webp" /></label>
                  <label>Alt text for image {index}<input name={`alt-${index}`} maxLength={160} /></label>
                </div>
              ))}
            </fieldset>
            <button type="submit" className="club-button">Publish event</button>
          </form>
        </>
      ) : (
        <form className="club-admin-form" action="/admin/manage?intent=login" method="post">
          <label>Username<input name="username" autoComplete="username" required maxLength={64} /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
          <button type="submit" className="club-button">Sign in</button>
        </form>
      )}
    </>
  );
}

export default function Admin({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="club-shell">
      <header className="club-wrap club-header">
        <Link className="club-wordmark" href="/">Convene<span> Club</span></Link>
        <Link href="/#events">Club events</Link>
      </header>
      <main className="club-wrap club-admin">
        <h1>Event manager</h1>
        <Suspense fallback={<p>Loading manager access…</p>}><ManagerPanel searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}
