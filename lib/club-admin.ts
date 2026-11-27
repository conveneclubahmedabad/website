import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export const sessionName = "convene_manager";
export const sessionDuration = 60 * 60 * 8;

export type ManagerUser = { username: string; salt: string; passwordHash: string };
export type AdminConfig = { key: string; origin: string; secure: boolean };

export function adminConfig(): AdminConfig | null {
  const key = process.env.CONVENE_SESSION_SECRET;
  if (!key || !/^[A-Za-z0-9_-]{43,}$/.test(key)) return null;
  try {
    const origin = new URL(process.env.CONVENE_ORIGIN || "http://localhost:3000");
    const secure = origin.protocol === "https:";
    if (!secure && (origin.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))) {
      return null;
    }
    return { key, origin: origin.origin, secure };
  } catch {
    return null;
  }
}

export function adminSetupStatus() {
  const key = process.env.CONVENE_SESSION_SECRET;
  if (!key) return "secret-missing";
  if (!/^[A-Za-z0-9_-]{43,}$/.test(key)) return "secret-invalid";
  try {
    const origin = new URL(process.env.CONVENE_ORIGIN || "http://localhost:3000");
    const secure = origin.protocol === "https:";
    if (!secure && (origin.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))) {
      return "origin-invalid";
    }
  } catch {
    return "origin-invalid";
  }
  return "ready";
}

export function equalSecret(first: string, second: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(first), digest(second));
}

function signature(key: string, payload: string) {
  return createHmac("sha256", key).update(`convene-manager-session:${payload}`).digest("base64url");
}

export function makeSession(key: string, username: string) {
  const expires = String(Math.floor(Date.now() / 1000) + sessionDuration);
  const payload = Buffer.from(JSON.stringify({ username, expires })).toString("base64url");
  return `${payload}.${signature(key, payload)}`;
}

export function passwordMatches(password: string, user: ManagerUser) {
  const expected = Buffer.from(user.passwordHash, "base64url");
  const actual = scryptSync(password, Buffer.from(user.salt, "base64url"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function findManager(username: string, password: string) {
  try {
    const data = JSON.parse(await readFile(resolve(process.env.CONVENE_DATA_DIR || ".convene-data", "users.json"), "utf8"));
    const users: ManagerUser[] = data.users;
    const user = users.find((entry) => entry.username.toLowerCase() === username.toLowerCase());
    if (!user || !passwordMatches(password, user)) return null;
    return user.username;
  } catch {
    return null;
  }
}

export async function isManager() {
  await connection();
  const session = (await cookies()).get(sessionName)?.value;
  const config = adminConfig();
  if (!config || !session || session.length > 512) return false;
  const [payload, signed] = session.split(".");
  if (!payload || !signed || !equalSecret(signed, signature(config.key, payload))) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof parsed.username === "string" && /^\d{10}$/.test(parsed.expires) &&
      Number(parsed.expires) > Date.now() / 1000 && await managerExists(parsed.username);
  } catch {
    return false;
  }
}

export async function managerExists(username: string) {
  try {
    const data = JSON.parse(await readFile(resolve(process.env.CONVENE_DATA_DIR || ".convene-data", "users.json"), "utf8"));
    return (data.users as ManagerUser[]).some((user) => user.username === username);
  } catch {
    return false;
  }
}

export async function hasManagerAccounts() {
  try {
    const data = JSON.parse(await readFile(resolve(process.env.CONVENE_DATA_DIR || ".convene-data", "users.json"), "utf8"));
    return Array.isArray(data.users) && data.users.length > 0;
  } catch {
    return false;
  }
}

export async function boundedForm(request: Request, limit: number) {
  if (!request.body || Number(request.headers.get("content-length")) > limit) return null;
  let received = 0;
  const body = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > limit) controller.error(new Error("Form exceeds upload limit"));
      else controller.enqueue(chunk);
    },
  }));
  return new Response(body, {
    headers: { "Content-Type": request.headers.get("content-type") || "" },
  }).formData().catch(() => null);
}
