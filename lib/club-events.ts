import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export type ClubEvent = {
  id: string;
  title: string;
  date: string;
  description: string;
  images: { alt: string }[];
  removed?: boolean;
};

export const decemberMeetup: ClubEvent = {
  id: "december-meetup-2026",
  title: "Convene Club Meetup",
  date: "2026-12-05",
  description: "A meetup for startup founders and students to talk about ideas, share what they’re building, and get to know each other.",
  images: [],
};

const eventIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const directory = () => resolve(process.env.CONVENE_DATA_DIR || ".convene-data", "events");
const validEventId = (id: string) => eventIdPattern.test(id) || id === decemberMeetup.id;

async function permanentlyDeletedIds(root: string) {
  const entries = await readdir(join(root, ".deleted")).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return new Set(entries.filter(validEventId));
}

export async function listEvents(includeRemoved = false) {
  const root = directory();
  const entries = await readdir(root).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const deleted = await permanentlyDeletedIds(root);
  const saved = await Promise.all(entries.filter((name) => validEventId(name) && !deleted.has(name)).map(async (id) => (
    JSON.parse(await readFile(join(root, id, "event.json"), "utf8")) as ClubEvent
  )));
  const seed = deleted.has(decemberMeetup.id) ? null : saved.find((event) => event.id === decemberMeetup.id) ?? decemberMeetup;
  return [...(seed ? [seed] : []), ...saved.filter((event) => event.id !== decemberMeetup.id)]
    .filter((event) => includeRemoved || !event.removed)
    .sort((first, second) => first.date.localeCompare(second.date));
}

export async function permanentlyDeleteEvent(id: string, expectedUpdatedAt: string) {
  if (!validEventId(id)) throw new Error("Invalid event ID");
  const root = directory();
  const path = join(root, id);
  const current = await readFile(join(path, "event.json"), "utf8")
    .then((data) => JSON.parse(data) as ClubEvent & { updatedAt?: string })
    .catch((error: NodeJS.ErrnoException) => error.code === "ENOENT" ? null : Promise.reject(error));
  if (!current || !current.removed) throw new Error("Only archived events can be permanently deleted");
  if (current.updatedAt !== expectedUpdatedAt) throw new Error("Event changed since it was loaded");

  const deletedDirectory = join(root, ".deleted");
  await mkdir(deletedDirectory, { recursive: true, mode: 0o700 });
  const marker = join(deletedDirectory, id);
  await writeFile(marker, "", { flag: "wx", mode: 0o600 });
  try {
    await rm(path, { recursive: true, force: false });
  } catch (error) {
    await rm(marker, { force: true });
    throw error;
  }
}

export async function setEventRemoved(id: string, removed: boolean, expectedUpdatedAt: string) {
  const root = directory();
  const path = join(root, id, "event.json");
  const current = await readFile(path, "utf8").then((data) => JSON.parse(data) as ClubEvent & { updatedAt?: string })
    .catch((error: NodeJS.ErrnoException) => error.code === "ENOENT" ? null : Promise.reject(error));
  if (!current) {
    if (id !== decemberMeetup.id || removed) throw new Error("Event not found");
  } else if (current.updatedAt !== expectedUpdatedAt) {
    throw new Error("Event changed since it was loaded");
  }
  const event = { ...(current ?? decemberMeetup), removed, updatedAt: new Date().toISOString() };
  await mkdir(root, { recursive: true, mode: 0o700 });
  const temporary = join(root, `.status-${id}-${randomUUID()}.tmp`);
  await writeFile(temporary, JSON.stringify(event));
  if (current) {
    const previous = join(root, `.status-${id}-${randomUUID()}.previous`);
    await rename(path, previous);
    try {
      await rename(temporary, path);
      await rm(previous, { force: true });
    } catch (error) {
      await rename(previous, path);
      await rm(temporary, { force: true });
      throw error;
    }
  } else await rename(temporary, path);
  return event;
}

export async function saveEvent(
  id: string | null,
  details: Omit<ClubEvent, "id" | "images">,
  images: { alt: string; bytes: Buffer }[],
  removeImages: number[],
  expectedUpdatedAt?: string,
) {
  const root = directory();
  await mkdir(root, { recursive: true, mode: 0o700 });
  const eventId = id ?? randomUUID();
  if (id && !validEventId(id)) throw new Error("Invalid event ID");
  if (id && (await permanentlyDeletedIds(root)).has(id)) throw new Error("Event has been permanently deleted");
  const destination = join(root, eventId);
  const current = await readFile(join(destination, "event.json"), "utf8")
    .then((data) => JSON.parse(data) as ClubEvent & { updatedAt?: string })
    .catch((error: NodeJS.ErrnoException) => error.code === "ENOENT" ? null : Promise.reject(error));
  const seedFallback = id === decemberMeetup.id && !current;
  if (id && !current && !seedFallback) throw new Error("Event not found");
  if (id && !seedFallback && current?.updatedAt !== expectedUpdatedAt) throw new Error("Event changed since it was loaded");
  if (seedFallback && expectedUpdatedAt !== "") throw new Error("Event changed since it was loaded");
  const staging = await mkdtemp(join(root, ".pending-"));
  const retained = current?.images ?? (id === decemberMeetup.id ? decemberMeetup.images : []);
  const nextImages = retained.filter((_, index) => !removeImages.includes(index)).map((image) => ({ ...image }));
  for (const image of images) {
    if (nextImages.length >= 3) throw new Error("At most three event images are allowed");
    nextImages.push({ alt: image.alt });
  }
  const removed = new Set(removeImages);
  const imageSources = retained.map((_, index) => index).filter((index) => !removed.has(index))
    .map((index) => ({ existing: index }));
  images.forEach((_, index) => imageSources.push({ existing: -1 - index }));
  try {
    const event = { ...details, id: eventId, images: nextImages, updatedAt: new Date().toISOString() };
    for (let index = 0; index < nextImages.length; index++) {
      const source = imageSources[index];
      if (source.existing < 0) await writeFile(join(staging, `${index}.webp`), images[-1 - source.existing].bytes);
      else await writeFile(join(staging, `${index}.webp`), await readFile(join(destination, `${source.existing}.webp`)));
    }
    await writeFile(join(staging, "event.json"), JSON.stringify(event));
    if (current) {
      const previous = join(root, `.previous-${eventId}`);
      await rename(destination, previous);
      try {
        await rename(staging, destination);
        await rm(previous, { recursive: true, force: true });
      } catch (error) {
        await rename(previous, destination);
        throw error;
      }
    } else await rename(staging, destination);
    return event;
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
}

export async function readEventImage(id: string, index: string) {
  if (!validEventId(id) || !/^[012]$/.test(index) || (await permanentlyDeletedIds(directory())).has(id)) return null;
  const root = directory();
  const event = await readFile(join(root, id, "event.json"), "utf8")
    .then((data) => JSON.parse(data) as ClubEvent)
    .catch((error: NodeJS.ErrnoException) => error.code === "ENOENT" ? null : Promise.reject(error));
  if (!event || event.removed) return null;
  return readFile(join(root, id, `${index}.webp`)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
}

export function eventDate(date: string) {
  return new Date(`${date}T00:00:00Z`);
}
