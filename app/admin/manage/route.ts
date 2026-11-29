import { NextResponse } from "next/server";
import sharp from "sharp";
import { adminConfig, boundedForm, findManager, isManager, makeSession, sessionDuration, sessionName } from "@/lib/club-admin";
import { eventDate, listEvents, permanentlyDeleteEvent, saveEvent, setEventRemoved } from "@/lib/club-events";

const maxImageBytes = 4 * 1024 * 1024;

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

  if (intent === "archive" || intent === "remove" || intent === "restore") {
    const form = await boundedForm(request, 8192);
    if (!form) return back("stale");
    const id = field(form, "id");
    const current = (await listEvents(true)).find((event) => event.id === id);
    if (!current || ((intent === "archive" || intent === "remove") && current.removed) || (intent === "restore" && !current.removed)) return back("stale");
    try {
      await setEventRemoved(id, intent !== "restore", field(form, "updatedAt"));
    } catch (error) {
      return back(error instanceof Error && error.message.includes("changed") ? "stale" : "storage");
    }
    return back(intent === "restore" ? "restored" : "archived");
  }
  if (intent === "delete") {
    const form = await boundedForm(request, 8192);
    if (!form) return back("stale");
    const id = field(form, "id");
    const current = (await listEvents(true)).find((event) => event.id === id);
    if (!current?.removed) return back("stale");
    try {
      await permanentlyDeleteEvent(id, field(form, "updatedAt"));
    } catch (error) {
      return back(error instanceof Error && error.message.includes("changed") ? "stale" : "storage");
    }
    return back("deleted");
  }
  if (intent !== "create" && intent !== "edit") return new Response(null, { status: 400 });
  const form = await boundedForm(request, 3 * maxImageBytes + 32 * 1024);
  if (!form) return back("upload");

  const title = field(form, "title");
  const description = field(form, "description");
  const date = field(form, "date");
  const parsedDate = eventDate(date);
  if (!title || title.length > 100 || !description || description.length > 1200 ||
      !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsedDate.valueOf()) ||
      parsedDate.toISOString().slice(0, 10) !== date) return back("details");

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

  const removeImages = [1, 2, 3].filter((index) => form.get(`remove-image-${index}`) === "on").map((index) => index - 1);
  const existing = intent === "edit" ? (await listEvents(true)).find((event) => event.id === field(form, "id")) : undefined;
  if (existing?.removed) return back("stale");
  if (intent === "edit" && !existing) return back("stale");
  if (existing && existing.images.length - removeImages.length + images.length > 3) return back("upload");
  try {
    await saveEvent(
      existing?.id ?? null,
      { title, description, date },
      images,
      removeImages,
      field(form, "updatedAt"),
    );
  } catch (error) {
    console.error("Convene event publication failed", error);
    return back(error instanceof Error && error.message.includes("changed") ? "stale" : "storage");
  }
  return back("saved");
}
