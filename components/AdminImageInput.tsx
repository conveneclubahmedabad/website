"use client";

import { useEffect, useRef, useState } from "react";

// Vercel rejects request bodies over 4.5 MB, so photos are resized in the browser before upload.
// The server still validates and re-encodes every image with sharp.
const maxEdge = 1600;
const targetBytes = 1_200_000;
const maxFormBytes = 4_200_000;

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= targetBytes) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Safari cannot encode WebP from a canvas and silently returns PNG, so fall back to JPEG there.
  let type = "image/webp";
  let quality = 0.86;
  let blob = await canvasBlob(canvas, type, quality);
  if (!blob || blob.type !== type) {
    type = "image/jpeg";
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await canvasBlob(canvas, type, quality);
  }
  while (blob && blob.size > targetBytes && quality > 0.5) {
    quality -= 0.08;
    blob = await canvasBlob(canvas, type, quality);
  }
  if (!blob) throw new Error("Could not encode image");
  const extension = type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "photo"}.${extension}`, { type, lastModified: Date.now() });
}

export function AdminImageInput({ name, label }: { name: string; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [tone, setTone] = useState<"ok" | "error" | "">("");

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || form.dataset.uploadGuard) return;
    form.dataset.uploadGuard = "1";
    form.addEventListener("submit", (event) => {
      const inputs = [...form.querySelectorAll<HTMLInputElement>('input[type="file"]')];
      if (inputs.some((input) => input.dataset.busy)) {
        event.preventDefault();
        window.alert("Photos are still being prepared. Try again in a moment.");
        return;
      }
      const total = inputs.reduce((sum, input) => sum + (input.files?.[0]?.size ?? 0), 0);
      if (total > maxFormBytes) {
        event.preventDefault();
        window.alert("These photos are too large to upload together. Remove one or use smaller photos.");
      }
    });
  }, []);

  async function onChange() {
    const input = inputRef.current!;
    const file = input.files?.[0];
    if (!file) {
      setNote("");
      setTone("");
      return;
    }
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      input.value = "";
      setNote("Use a JPEG, PNG, or WebP photo.");
      setTone("error");
      return;
    }
    input.dataset.busy = "1";
    setNote("Preparing photo…");
    setTone("");
    try {
      const prepared = await shrink(file);
      if (prepared !== file) {
        const transfer = new DataTransfer();
        transfer.items.add(prepared);
        input.files = transfer.files;
      }
      setNote(`Ready · ${Math.max(1, Math.round(prepared.size / 1024))} KB`);
      setTone("ok");
    } catch {
      const fits = file.size <= targetBytes * 2;
      if (!fits) input.value = "";
      setNote(fits ? "Ready" : "This photo couldn’t be resized here. Use a smaller photo (under 2 MB).");
      setTone(fits ? "ok" : "error");
    } finally {
      delete input.dataset.busy;
    }
  }

  return (
    <label>
      {label}
      <input ref={inputRef} type="file" name={name} accept="image/jpeg,image/png,image/webp" onChange={onChange} />
      {note && <span className={`club-upload-note${tone ? ` club-upload-note--${tone}` : ""}`} role="status">{note}</span>}
    </label>
  );
}
