import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { BlobPreconditionFailedError, del, get, list, put } from "@vercel/blob";

/**
 * Key/value file storage for events & images.
 *
 * - Production (Vercel): a **private** Vercel Blob store, used whenever the store is connected to the
 *   project — either BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID with Vercel's automatic OIDC token.
 * - Local development: files under CONVENE_DATA_DIR (default `.convene-data`).
 *   Set CONVENE_STORAGE=fs to force local files even when a Blob token is present
 *   (e.g. after `vercel env pull`, so local testing never touches production data).
 *
 * Keys are POSIX-style paths such as `events/<id>/event.json`.
 */
export type StoredJson<T> = { data: T; etag: string };

/** Thrown when a conditional write finds that the stored value changed since it was read. */
export class StorageConflictError extends Error {
  constructor() {
    super("Stored value changed since it was loaded");
  }
}

type WriteJsonOptions = {
  /** Only write if the current value still has this ETag. */
  ifMatch?: string;
  /** Only write if nothing exists at the key yet. */
  ifAbsent?: boolean;
};

interface Storage {
  readonly kind: "blob" | "fs";
  readJson<T>(key: string): Promise<StoredJson<T> | null>;
  writeJson(key: string, data: unknown, options?: WriteJsonOptions): Promise<void>;
  /** Image bytes. Keys are unique per upload, so cached reads are always correct. */
  readBytes(key: string): Promise<Buffer | null>;
  writeBytes(key: string, bytes: Buffer, contentType: string): Promise<void>;
  /** All keys under a prefix (recursive). */
  list(prefix: string): Promise<string[]>;
  remove(keys: string[]): Promise<void>;
}

// ---------------------------------------------------------------- Vercel Blob

const blobStorage: Storage = {
  kind: "blob",

  async readJson<T>(key: string) {
    // Bypass the CDN so admins always see (and conflict-check against) the latest version.
    const result = await get(key, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    const text = await new Response(result.stream).text();
    return { data: JSON.parse(text) as T, etag: result.blob.etag };
  },

  async writeJson(key, data, options = {}) {
    try {
      await put(key, JSON.stringify(data), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: !options.ifAbsent,
        ifMatch: options.ifMatch,
        cacheControlMaxAge: 60,
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) throw new StorageConflictError();
      // allowOverwrite: false on an existing key
      if (options.ifAbsent && error instanceof Error && /already exists/i.test(error.message)) throw new StorageConflictError();
      throw error;
    }
  },

  async readBytes(key) {
    const result = await get(key, { access: "private" });
    if (!result || result.statusCode !== 200) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  },

  async writeBytes(key, bytes, contentType) {
    await put(key, bytes, {
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: false,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
  },

  async list(prefix) {
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      keys.push(...page.blobs.map((blob) => blob.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return keys;
  },

  async remove(keys) {
    for (let index = 0; index < keys.length; index += 500) await del(keys.slice(index, index + 500));
  },
};

// ------------------------------------------------------------- Local files

const fsRoot = () => resolve(/* turbopackIgnore: true */ process.env.CONVENE_DATA_DIR || ".convene-data");

function fsPath(key: string) {
  const root = fsRoot();
  const path = resolve(root, ...key.split("/"));
  if (path !== root && !path.startsWith(root + sep)) throw new Error("Invalid storage key");
  return path;
}

const etagOf = (text: string) => createHash("sha256").update(text).digest("base64url");
const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT";

async function atomicWrite(path: string, contents: string | Buffer) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, contents, { mode: 0o600 });
  try {
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

const fsStorage: Storage = {
  kind: "fs",

  async readJson<T>(key: string) {
    const text = await readFile(fsPath(key), "utf8").catch((error) => (missing(error) ? null : Promise.reject(error)));
    return text === null ? null : { data: JSON.parse(text) as T, etag: etagOf(text) };
  },

  async writeJson(key, data, options = {}) {
    const path = fsPath(key);
    if (options.ifMatch || options.ifAbsent) {
      const current = await readFile(path, "utf8").catch((error) => (missing(error) ? null : Promise.reject(error)));
      if (options.ifAbsent && current !== null) throw new StorageConflictError();
      if (options.ifMatch && (current === null || etagOf(current) !== options.ifMatch)) throw new StorageConflictError();
    }
    await atomicWrite(path, JSON.stringify(data));
  },

  async readBytes(key) {
    return readFile(fsPath(key)).catch((error) => (missing(error) ? null : Promise.reject(error)));
  },

  async writeBytes(key, bytes) {
    await atomicWrite(fsPath(key), bytes);
  },

  async list(prefix) {
    const base = fsPath(prefix.replace(/\/$/, ""));
    const entries = await readdir(base, { recursive: true, withFileTypes: true })
      .catch((error) => (missing(error) ? [] : Promise.reject(error)));
    return entries
      .filter((entry) => entry.isFile() && !entry.name.endsWith(".tmp"))
      .map((entry) => relative(fsRoot(), join(entry.parentPath, entry.name)).split(sep).join("/"));
  },

  async remove(keys) {
    await Promise.all(keys.map((key) => rm(fsPath(key), { force: true })));
    // Drop folders left empty (Blob has no folders, so this keeps both backends equivalent).
    const folders = [...new Set(keys.map((key) => dirname(fsPath(key))))];
    await Promise.all(folders.map((folder) => rmdir(folder).catch(() => {})));
  },
};

const blobConfigured = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

export function storage(): Storage {
  const forced = process.env.CONVENE_STORAGE;
  if (forced === "fs") return fsStorage;
  if (forced === "blob" || blobConfigured()) return blobStorage;
  return fsStorage;
}

/** On Vercel the disk is read-only and temporary, so saving events requires a connected Blob store. */
export function storageReady() {
  return !(process.env.VERCEL && storage().kind === "fs");
}
