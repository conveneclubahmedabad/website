import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import sharp from "sharp";
import { adminConfig, boundedForm, findManager, isManager, makeSession, sessionDuration, sessionName } from "@/lib/club-admin";
import { deleteEvent, eventDate, eventsCacheTag, listEvents, saveEvent, setEventRemoved } from "@/lib/club-events";

const maxImageBytes = 4 * 1024 * 1024;
// Vercel rejects request bodies above 4.5 MB; the admin form resizes photos in the browser to stay under this.
const maxUploadBytes = 4_400_000;

function back(status?: string) {
  return new NextResponse(null, {
    status: 303,
    headers: { Location: status ? `/admin?status=${status}` : "/admin", "Cache-Control": "no-store" },
  });
}

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "" when empty, the normalized URL when it is a valid https link, null when invalid. */
function httpsUrl(value: string) {
  if (!value) return "";
  if (value.length > 500) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const intent = new URL(request.url).searchParams.get("intent");
  if (intent !== "login" && !(await isManager())) {
    return new Response("Manager sign-in required", { status: 401 });
  }
  const config = adminConfig();
  if (!config || request.headers.get("origin") !== config.origin) {
    return new Response("Request origin not allowed", { status: 403 });
  }
  const cookie = { name: sessionName, httpOnly: true, sameSite: "strict" as const, secure: config.secure, path: "/admin" };

  if (intent === "login") {
    const form = await boundedForm(request, 8192);
    if (!form) return back("login");
    const username = field(form, "username");
    const password = field(form, "password");
    const manager = username.length <= 64 && password.length <= 256
      ? await findManager(username, password)
      : null;
    if (!manager) return back("login");
    const response = back();
    response.cookies.set({ ...cookie, value: makeSession(config.key, manager), maxAge: sessionDuration });
    return response;
  }

  if (intent === "logout") {
    const response = back();
    response.cookies.set({ ...cookie, value: "", maxAge: 0 });
    return response;
  }

  if (intent === "archive" || intent === "unarchive") {
    const form = await boundedForm(request, 8192);
    if (!form) return back("stale");
    const id = field(form, "id");
    const current = (await listEvents(true)).find((event) => event.id === id);
    if (!current || (intent === "archive" && current.removed) || (intent === "unarchive" && !current.removed)) return back("stale");
    try {
      await setEventRemoved(id, intent === "archive", field(form, "updatedAt"));
    } catch (error) {
      return back(error instanceof Error && error.message.includes("changed") ? "stale" : "storage");
    }
    revalidateTag(eventsCacheTag, { expire: 0 });
    return back(intent === "archive" ? "archived" : "unarchived");
  }

  if (intent === "delete") {
    const form = await boundedForm(request, 8192);
    if (!form) return back("stale");
    const id = field(form, "id");
    if (!(await listEvents(true)).some((event) => event.id === id)) return back("stale");
    try {
      await deleteEvent(id, field(form, "updatedAt"));
    } catch (error) {
      return back(error instanceof Error && error.message.includes("changed") ? "stale" : "storage");
    }
    revalidateTag(eventsCacheTag, { expire: 0 });
    return back("deleted");
  }

  if (intent !== "create" && intent !== "edit") return new Response(null, { status: 400 });
  const form = await boundedForm(request, maxUploadBytes);
  if (!form) return back("upload");

  const title = field(form, "title");
  const description = field(form, "description");
  const date = field(form, "date");
  const parsedDate = eventDate(date);
  if (!title || title.length > 100 || !description || description.length > 1200 ||
      !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsedDate.valueOf()) ||
      parsedDate.toISOString().slice(0, 10) !== date) return back("details");

  const startTime = field(form, "startTime");
  const endTime = field(form, "endTime");
  if ((startTime && !timePattern.test(startTime)) || (endTime && !timePattern.test(endTime)) ||
      (endTime && !startTime) || (startTime && endTime && endTime <= startTime)) return back("time");
  const venue = field(form, "venue");
  const address = field(form, "address");
  const access = field(form, "access");
  const speakers = field(form, "speakers").replace(/\s*,\s*/g, ", ");
  const feeText = field(form, "entryFee");
  if (venue.length > 120 || address.length > 200 || access.length > 80 || speakers.length > 200) return back("details");
  if (feeText && !/^\d{1,6}$/.test(feeText)) return back("fee");
  const entryFee = feeText ? Number(feeText) : undefined;
  const mapUrl = httpsUrl(field(form, "mapUrl"));
  const registerUrl = httpsUrl(field(form, "registerUrl"));
  if (mapUrl === null || registerUrl === null) return back("links");

  const images: { alt: string; bytes: Buffer }[] = [];
  for (const index of [1, 2, 3]) {
    const file = form.get(`image-${index}`);
    if (!(file instanceof File) || (!file.size && !file.name)) continue;
    const alt = field(form, `alt-${index}`);
    if (!alt || alt.length > 160 || !file.size || file.size > maxImageBytes) return back("upload");
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25_000_000 });
      const { format, pages } = await image.metadata();
      if (!format || !["jpeg", "png", "webp"].includes(format) || (pages ?? 1) > 1) return back("upload");
      const bytes = await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      images.push({ alt, bytes });
    } catch {
      return back("upload");
    }
  }

  const existing = intent === "edit" ? (await listEvents(true)).find((event) => event.id === field(form, "id")) : undefined;
  if (intent === "edit" && !existing) return back("stale");
  const existingCount = existing?.images.length ?? 0;
  const removeImages = Array.from({ length: existingCount }, (_, index) => index).filter(
    (index) => form.get(`remove-image-${index + 1}`) === "on",
  );
  const keptNonStaticCount = existing
    ? existing.images.filter((image, index) => !image.src && !removeImages.includes(index)).length
    : 0;
  if (images.length > 0 && keptNonStaticCount + images.length > 3) return back("upload");
  try {
    await saveEvent(
      existing?.id ?? null,
      { title, description, date, startTime, endTime, venue, address, mapUrl, registerUrl, access, entryFee, speakers },
      images,
      removeImages,
      field(form, "updatedAt"),
    );
  } catch (error) {
    console.error("Convene event publication failed", error);
    return back(error instanceof Error && error.message.includes("changed") ? "stale" : "storage");
  }
  revalidateTag(eventsCacheTag, { expire: 0 });
  return back(intent === "create" ? "created" : "saved");
}
