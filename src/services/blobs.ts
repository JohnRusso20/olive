"use client";
import { createStore, get, set, del, keys } from "idb-keyval";

/** IndexedDB stores for binary data (generated images, user photos). */
let imgStore: ReturnType<typeof createStore> | null = null;
let photoStore: ReturnType<typeof createStore> | null = null;
export const images = () => (imgStore ??= createStore("olive-images", "img"));
export const photos = () => (photoStore ??= createStore("olive-photos", "photo"));

export const idb = { get, set, del, keys };

/** Downscale any image blob to a compact webp/jpeg. */
export async function compress(blob: Blob, max = 640, type = "image/webp", quality = 0.86): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, type, quality));
  if (out && out.type === type) return out;
  return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality))) ?? blob;
}

export function b64ToBlob(b64: string, mime: string) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export async function blobToB64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
