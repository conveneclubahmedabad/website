// Verifies the private Vercel Blob store works the way the app expects.
// Usage: BLOB_READ_WRITE_TOKEN=... npm run blob:check   (or after `vercel env pull .env.local`: node --env-file=.env.local scripts/check-blob.mjs)
// Writes and deletes a few files under `__check/`; does not touch event data.
import { BlobPreconditionFailedError, del, get, list, put } from "@vercel/blob";

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("BLOB_READ_WRITE_TOKEN is not set.");
  process.exit(1);
}
const prefix = `__check/${Date.now()}/`;
const step = (name) => console.log(`✓ ${name}`);
const read = async (key) => {
  const result = await get(key, { access: "private", useCache: false });
  return result && result.statusCode === 200 ? { text: await new Response(result.stream).text(), etag: result.blob.etag } : null;
};

try {
  const key = `${prefix}event.json`;
  await put(key, JSON.stringify({ v: 1 }), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: false });
  step("private write");

  const first = await read(key);
  if (first?.text !== '{"v":1}') throw new Error(`read back ${first?.text}`);
  step("private read (uncached)");

  try {
    await put(key, "{}", { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: false });
    throw new Error("create-only write overwrote an existing blob");
  } catch (error) {
    if (!/already exists/i.test(error.message)) throw error;
  }
  step("create-only write refuses to overwrite");

  await put(key, JSON.stringify({ v: 2 }), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, ifMatch: first.etag });
  step("conditional overwrite with matching ETag");

  try {
    await put(key, JSON.stringify({ v: 3 }), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, ifMatch: first.etag });
    throw new Error("stale ETag write succeeded");
  } catch (error) {
    if (!(error instanceof BlobPreconditionFailedError)) throw error;
  }
  step("conditional overwrite with stale ETag is rejected");

  if ((await read(key))?.text !== '{"v":2}') throw new Error("unexpected content after conditional writes");
  step("latest content visible");

  const { blobs } = await list({ prefix });
  if (!blobs.some((blob) => blob.pathname === key)) throw new Error("list did not return the blob");
  step("list");

  if (!(await get(`${prefix}missing.json`, { access: "private", useCache: false }))) step("missing blob returns null");
  else throw new Error("missing blob returned content");

  console.log("\nBlob store is ready for Convene Club.");
} catch (error) {
  console.error(`\n✗ ${error.message}`);
  process.exitCode = 1;
} finally {
  const { blobs } = await list({ prefix });
  if (blobs.length) await del(blobs.map((blob) => blob.pathname));
}
