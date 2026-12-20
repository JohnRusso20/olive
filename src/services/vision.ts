"use client";
import type { FoodCandidate, FoodCategory } from "@/lib/types";
import { inferCategory } from "@/lib/search";
import { apiFetch } from "./api";
import { blobToB64, compress } from "./blobs";

export interface VisionResult { title: string; items: FoodCandidate[] }

interface RawItem {
  name: string; serving_label: string; grams?: number; category?: FoodCategory; confidence?: number;
  calories: number; protein: number; carbs: number; fat: number; fiber: number; sugar?: number; sat_fat?: number; sodium?: number;
}

export async function analyzePhoto(blob: Blob, hint?: string): Promise<VisionResult> {
  const small = await compress(blob, 1280, "image/jpeg", 0.85);
  const image = await blobToB64(small);
  const r = await apiFetch("/api/vision", { method: "POST", body: JSON.stringify({ image, mime: "image/jpeg", hint }) });
  if (!r.ok) throw new Error(r.status === 503 ? "unavailable" : "failed");
  const json = (await r.json()) as { title: string; items: RawItem[] };
  return {
    title: json.title,
    items: (json.items ?? []).map((i, idx) => ({
      key: `photo:${idx}:${i.name}`,
      name: i.name,
      serving: { label: i.serving_label, grams: i.grams },
      nutrients: {
        calories: Math.round(i.calories), protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber ?? 0,
        sugar: i.sugar, satFat: i.sat_fat, sodium: i.sodium,
      },
      source: "photo",
      category: i.category ?? inferCategory(i.name),
    })),
  };
}
