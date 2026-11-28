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

/**
 * Manager accounts come from:
 * 1. CONVENE_ADMIN_USERNAME + CONVENE_ADMIN_PASSWORD_HASH (production / Vercel), where the hash is
 *    `scrypt:<salt>:<hash>` as printed by `npm run manager:hash`. The plain password is never stored.
 * 2. `.convene-data/users.json` created by `npm run manager:add` (local development).
 */
function envManager(): ManagerUser | null {
  const username = process.env.CONVENE_ADMIN_USERNAME?.trim();
  const match = /^scrypt:([A-Za-z0-9_-]{16,}):([A-Za-z0-9_-]{80,})$/.exec(process.env.CONVENE_ADMIN_PASSWORD_HASH?.trim() ?? "");
  if (!username || !match) return null;
  return { username, salt: match[1], passwordHash: match[2] };
}

async function loadManagers(): Promise<ManagerUser[]> {
  const managers: ManagerUser[] = [];
  const fromEnv = envManager();
  if (fromEnv) managers.push(fromEnv);
  try {
    const data = JSON.parse(await readFile(resolve(/* turbopackIgnore: true */ process.env.CONVENE_DATA_DIR || ".convene-data", "users.json"), "utf8"));
    if (Array.isArray(data.users)) {
      for (const user of data.users as ManagerUser[]) {
        if (!managers.some((entry) => entry.username.toLowerCase() === user.username.toLowerCase())) managers.push(user);
      }
    }
  } catch {
    // No local users file (always the case on Vercel).
  }
  return managers;
}

export async function findManager(username: string, password: string) {
  const user = (await loadManagers()).find((entry) => entry.username.toLowerCase() === username.toLowerCase());
  if (!user) return null;
  try {
    return passwordMatches(password, user) ? user.username : null;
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
  return (await loadManagers()).some((user) => user.username === username);
}

export async function hasManagerAccounts() {
  return (await loadManagers()).length > 0;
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
