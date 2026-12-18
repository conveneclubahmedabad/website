import { randomUUID } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { storage, StorageConflictError } from "@/lib/storage";

export type ClubEventImage = {
  alt: string;
  file?: string;
  /** Static public path (e.g. "/founders-connect/img-3090.webp") for built-in seed photos. */
  src?: string;
};

export type ClubEvent = {
  id: string;
  title: string;
  date: string;
  description: string;
  /** `src` is a public static asset; `file` is the image's name inside the event folder; older events without either use `<index>.webp`. */
  images: ClubEventImage[];
  /** "HH:MM", 24-hour, local Ahmedabad time */
  startTime?: string;
  endTime?: string;
  /** Venue name, e.g. "Nirma University" */
  venue?: string;
  address?: string;
  /** https link to Google Maps / Apple Maps */
  mapUrl?: string;
  /** Optional https registration form; no link means no Register button */
  registerUrl?: string;
  /** Who can attend, e.g. "Open to Nirma alumni" */
  access?: string;
  /** Entry fee in rupees; 0 = free. Undefined = not stated yet. */
  entryFee?: number;
  /** Speakers / hosts, comma-separated, e.g. "Asha Patel, Rohan Shah" */
  speakers?: string;
  /** Archived: hidden from the public site, still editable in the manager */
  removed?: boolean;
  /** Permanently deleted (only used as a tombstone for the built-in seed event) */
  deleted?: boolean;
  updatedAt?: string;
};

export type EventDetails = Omit<ClubEvent, "id" | "images" | "removed" | "deleted" | "updatedAt">;

export const eventsCacheTag = "club-events";

const previousDecemberMeetupTitle = "Convene Club Meetup";
const previousDecemberMeetupDescription =
  "A meetup for startup founders and students to talk about ideas, share what they’re building, and get to know each other.";

export const decemberMeetup: ClubEvent = {
  id: "december-meetup-2026",
  title: "Founders Connect",
  date: "2026-12-05",
  description: [
    "Founders Connect brought together startup founders—alumni of Nirma University from diverse companies—and students for an evening of candid insights and networking.",
    "The session opened with 45 minutes of open networking, giving students the opportunity to connect directly with the visiting founders and expand their network. This was followed by a 90-minute panel discussion in which the founders shared how they launched their companies, acquired their early customers, and navigated their entrepreneurial journeys, before taking questions from the audience.",
    "Following a refreshment break, a participant pitched their startup idea to the room, bringing the evening to a close.",
  ].join("\n\n"),
  access: "Open to Nirma alumni",
  registerUrl: "https://forms.gle/i2Mi4FEb4GJFakqV6",
  images: [
    {
      src: "/founders-connect/img-3090.webp",
      alt: "Founders, students, and organizers gathered for a group photo at Founders Connect",
    },
    {
      src: "/founders-connect/img-3094.webp",
      alt: "Six organizers and attendees standing together at Founders Connect",
    },
    {
      src: "/founders-connect/img-3041.webp",
      alt: "Founders Connect welcome screen and seating setup before the session began",
    },
    {
      src: "/founders-connect/img-3057.webp",
      alt: "Nirma alumni founders speaking during the panel discussion with students listening",
    },
    {
      src: "/founders-connect/img-3068.webp",
      alt: "Panelists discussing startup journeys while a moderator addresses the audience",
    },
    {
      src: "/founders-connect/img-3080.webp",
      alt: "Speaker pitching an idea in front of the presentation screen during Founders Connect",
    },
    {
      src: "/founders-connect/img-3088.webp",
      alt: "Founder presenting on stage to an engaged audience at Founders Connect",
    },
  ],
};

const previousDecemberMeetupRegistrationUrl = "https://forms.gle/XXEV6Vo29oCNKLPs9";

export function eventRegistrationUrl(event: Pick<ClubEvent, "id" | "registerUrl">) {
  if (event.id === decemberMeetup.id && (!event.registerUrl || event.registerUrl === previousDecemberMeetupRegistrationUrl)) {
    return decemberMeetup.registerUrl;
  }
  return event.registerUrl;
}

const eventIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const validId = (id: string) => eventIdPattern.test(id) || id === decemberMeetup.id;
const eventKey = (id: string) => `events/${id}/event.json`;
const imageFile = (event: ClubEvent, index: number) => event.images[index]?.file ?? `${index}.webp`;
const imageKey = (event: ClubEvent, index: number) => `events/${event.id}/${imageFile(event, index)}`;
const conflict = () => new Error("Event changed since it was loaded");

type StoredEvent = { event: ClubEvent; etag: string } | null;

async function readEvent(id: string): Promise<StoredEvent> {
  const stored = await storage().readJson<ClubEvent>(eventKey(id));
  return stored && { event: stored.data, etag: stored.etag };
}

/** Write an event, failing with a "changed" error if someone else saved it first. */
async function writeEvent(event: ClubEvent, previous: StoredEvent) {
  try {
    await storage().writeJson(eventKey(event.id), event, previous ? { ifMatch: previous.etag } : { ifAbsent: true });
  } catch (error) {
    throw error instanceof StorageConflictError ? conflict() : error;
  }
}

export async function listEvents(includeRemoved = false) {
  const keys = await storage().list("events/");
  const ids = [...new Set(keys.map((key) => key.split("/")).filter((parts) => parts.length === 3 && parts[2] === "event.json")
    .map((parts) => parts[1]).filter(validId))];
  const saved = (await Promise.all(ids.map(async (id) => (await readEvent(id))?.event))).filter((event): event is ClubEvent => !!event);
  const savedSeed = saved.find((event) => event.id === decemberMeetup.id);
  const seed = savedSeed
    ? {
        ...savedSeed,
        // Upgrade the previously published seed details/photos while preserving later manager edits.
        title: savedSeed.title === previousDecemberMeetupTitle ? decemberMeetup.title : savedSeed.title,
        description:
          savedSeed.description === previousDecemberMeetupDescription
            ? decemberMeetup.description
            : savedSeed.description,
        images: savedSeed.images.length ? savedSeed.images : decemberMeetup.images,
        // Upgrade the previously published form URL while preserving later manager edits.
        registerUrl: eventRegistrationUrl(savedSeed),
      }
    : decemberMeetup;
  return [seed, ...saved.filter((event) => event.id !== decemberMeetup.id)]
    .filter((event) => !event.deleted && (includeRemoved || !event.removed))
    .sort((first, second) => first.date.localeCompare(second.date));
}

export function todayIst() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

/** Public (non-archived) events + current IST date, cached so the landing page can be served from the static shell. */
export async function listPublicEvents() {
  "use cache";
  cacheLife("hours");
  cacheTag(eventsCacheTag);
  return listEvents();
}

export async function getCachedTodayIst() {
  "use cache";
  cacheLife("hours");
  return todayIst();
}

/** Versioned URL so edited images are never served from a stale immutable cache. */
export function eventImageUrl(event: ClubEvent, index: number) {
  const staticSrc = event.images[index]?.src;
  if (staticSrc) return staticSrc;
  const version = event.updatedAt ? `?v=${encodeURIComponent(event.updatedAt)}` : "";
  return `/event-images/${event.id}/${index}${version}`;
}

/** Archive (removed = true) or unarchive an event. */
export async function setEventRemoved(id: string, removed: boolean, expectedUpdatedAt: string) {
  if (!validId(id)) throw new Error("Event not found");
  const current = await readEvent(id);
  if (!current && id !== decemberMeetup.id) throw new Error("Event not found");
  if ((current?.event.updatedAt ?? "") !== expectedUpdatedAt) throw conflict();
  const event: ClubEvent = { ...(current?.event ?? decemberMeetup), removed, updatedAt: new Date().toISOString() };
  await writeEvent(event, current);
  return event;
}

export async function saveEvent(
  id: string | null,
  details: EventDetails,
  images: { alt: string; bytes: Buffer }[],
  removeImages: number[],
  expectedUpdatedAt?: string,
) {
  if (id && !validId(id)) throw new Error("Invalid event ID");
  const eventId = id ?? randomUUID();
  const current = id ? await readEvent(id) : null;
  if (id && !current && id !== decemberMeetup.id) throw new Error("Event not found");
  if (id && (current?.event.updatedAt ?? "") !== (expectedUpdatedAt ?? "")) throw conflict();

  const base = current?.event ?? (id === decemberMeetup.id ? decemberMeetup : null);
  const retained = (base?.images ?? []).map((image, index) =>
    image.src ? image : { ...image, file: imageFile(base!, index) },
  );
  const kept = retained.filter((_, index) => !removeImages.includes(index));
  const dropped = retained.filter((image, index) => !image.src && removeImages.includes(index));
  if (images.length > 0 && kept.filter((image) => !image.src).length + images.length > 3) {
    throw new Error("At most three event images are allowed");
  }

  // New images get unique names, so nothing already published is ever overwritten.
  const added = images.map((image) => ({ alt: image.alt, file: `${randomUUID()}.webp`, bytes: image.bytes }));
  const store = storage();
  try {
    await Promise.all(added.map((image) => store.writeBytes(`events/${eventId}/${image.file}`, image.bytes, "image/webp")));
    const event: ClubEvent = {
      ...details,
      id: eventId,
      images: [...kept, ...added.map(({ alt, file }) => ({ alt, file }))],
      removed: current?.event.removed ?? false,
      updatedAt: new Date().toISOString(),
    };
    await writeEvent(event, current);
    await store.remove(dropped.map((image) => `events/${eventId}/${image.file!}`)).catch((error) => {
      console.error("Convene: could not remove replaced event images", error);
    });
    return event;
  } catch (error) {
    await store.remove(added.map((image) => `events/${eventId}/${image.file}`)).catch(() => {});
    throw error;
  }
}

/** Permanently delete an event and its images. The built-in seed event is replaced by a tombstone. */
export async function deleteEvent(id: string, expectedUpdatedAt: string) {
  if (!validId(id)) throw new Error("Invalid event ID");
  const current = await readEvent(id);
  if (!current && id !== decemberMeetup.id) throw new Error("Event not found");
  if ((current?.event.updatedAt ?? "") !== expectedUpdatedAt) throw conflict();
  const store = storage();
  if (id === decemberMeetup.id) {
    await writeEvent({ ...decemberMeetup, deleted: true, updatedAt: new Date().toISOString() }, current);
    const images = (await store.list(`events/${id}/`)).filter((key) => !key.endsWith("/event.json"));
    await store.remove(images);
    return;
  }
  // Remove the event record first so a partial failure never leaves a visible event without images.
  await store.remove([eventKey(id)]);
  await store.remove(await store.list(`events/${id}/`));
}

export async function readEventImage(id: string, index: string) {
  if (!validId(id) || !/^\d+$/.test(index)) return null;
  const current = await readEvent(id);
  const event = current?.event;
  const position = Number(index);
  if (!event || event.deleted || position >= event.images.length || event.images[position]?.src) return null;
  return storage().readBytes(imageKey(event, position));
}

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
const formatTime = (time: string) => timeFormat.format(new Date(`1970-01-01T${time}:00Z`)).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toUpperCase()}`);

/** "6:00 PM – 9:00 PM", "6:00 PM", or "" */
export function eventTimeRange(event: Pick<ClubEvent, "startTime" | "endTime">) {
  if (!event.startTime) return "";
  return event.endTime ? `${formatTime(event.startTime)} – ${formatTime(event.endTime)}` : formatTime(event.startTime);
}

/** ISO 8601 with India offset for structured data, or the plain date when no time is set. */
export function eventIso(date: string, time?: string) {
  return time ? `${date}T${time}:00+05:30` : date;
}

export function eventDate(date: string) {
  return new Date(`${date}T00:00:00Z`);
}
