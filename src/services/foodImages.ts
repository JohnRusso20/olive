"use client";
/**
 * Generated food imagery: one consistent studio image per food name, generated
 * once (server → Gemini/OpenAI), compressed, cached forever in IndexedDB.
 */
import { useEffect, useState } from "react";
import { normalize } from "@/lib/search";
import { apiFetch } from "./api";
import { b64ToBlob, compress, idb, images } from "./blobs";
import { useFeatures } from "./features";

export type ImgStatus = "idle" | "cached" | "generating" | "fresh" | "none";
interface Snapshot { status: ImgStatus; url?: string }

const snap = new Map<string, Snapshot>();
const subs = new Map<string, Set<() => void>>();
const queue: { key: string; name: string; category?: string; serving?: string }[] = [];
const failed = new Set<string>();
let active = 0;
const MAX_CONCURRENT = 2;

export const imageKey = (name: string) => normalize(name).replace(/\b(\d+%|nonfat|low fat|unsweetened)\b/g, "").replace(/\s+/g, " ").trim();

function emit(key: string, s: Snapshot) {
  snap.set(key, s);
  subs.get(key)?.forEach((f) => f());
}

async function pump() {
  while (active < MAX_CONCURRENT && queue.length) {
    const job = queue.shift()!;
    active++;
    generate(job).finally(() => { active--; pump(); });
  }
}

async function generate(job: { key: string; name: string; category?: string; serving?: string }) {
  try {
    const r = await apiFetch("/api/image", { method: "POST", body: JSON.stringify({ name: job.name, category: job.category }) });
    if (!r.ok) {
      const detail = (await r.json().catch(() => null))?.detail;
      useFeatures.setState({ imageError: typeof detail === "string" ? detail : `Image service returned ${r.status}` });
      throw new Error(String(r.status));
    }
    const { data, mime } = await r.json();
    const blob = await compress(b64ToBlob(data, mime), 768);
    useFeatures.setState({ imageError: undefined });
    await idb.set(job.key, blob, images());
    emit(job.key, { status: "fresh", url: URL.createObjectURL(blob) });
  } catch {
    failed.add(job.key);
    emit(job.key, { status: "none" });
  }
}

async function resolve(key: string, name: string, category?: string) {
  if (snap.has(key)) return;
  snap.set(key, { status: "idle" });
  try {
    const blob = await idb.get<Blob>(key, images());
    if (blob) return emit(key, { status: "cached", url: URL.createObjectURL(blob) });
  } catch {}
  const f = useFeatures.getState();
  if (!f.loaded) await f.load();
  if (!useFeatures.getState().images || failed.has(key)) return emit(key, { status: "none" });
  emit(key, { status: "generating" });
  queue.push({ key, name, category });
  pump();
}

/** Mark a fresh image as already revealed so other tiles don't replay the shader. */
export function markSeen(key: string) {
  const s = snap.get(key);
  if (s?.status === "fresh") snap.set(key, { ...s, status: "cached" });
}

async function peek(key: string) {
  if (snap.has(key)) return;
  try {
    const blob = await idb.get<Blob>(key, images());
    if (blob && !snap.has(key)) emit(key, { status: "cached", url: URL.createObjectURL(blob) });
  } catch {}
}

export function useFoodImage(name: string, category?: string, generate = true): Snapshot & { key: string } {
  const key = imageKey(name);
  const [, force] = useState(0);
  useEffect(() => {
    const set = subs.get(key) ?? new Set();
    const f = () => force((n) => n + 1);
    set.add(f);
    subs.set(key, set);
    if (generate) resolve(key, name, category); else peek(key);
    return () => { set.delete(f); };
  }, [key, name, category, generate]);
  return { key, ...(snap.get(key) ?? { status: "idle" }) };
}

/** Pre-warm images for a list of foods (e.g. after a photo analysis). */
export function prefetchImages(items: { name: string; category?: string }[]) {
  items.forEach((i) => resolve(imageKey(i.name), i.name, i.category));
}
