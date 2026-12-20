"use client";
import { foodToCandidate, searchLibrary, searchLocalDb } from "@/lib/search";
import type { Food, FoodCandidate } from "@/lib/types";
import { apiFetch } from "./api";

const remoteCache = new Map<string, FoodCandidate[]>();

export function searchOnDevice(query: string, foods: Food[]) {
  const lib = searchLibrary(query, foods, 8).map(foodToCandidate);
  const libNames = new Set(lib.map((c) => c.name.toLowerCase()));
  const db = searchLocalDb(query, 12).filter((d) => !libNames.has(d.name.toLowerCase()));
  return { library: lib, database: db as FoodCandidate[] };
}

export async function searchRemote(query: string, signal?: AbortSignal): Promise<FoodCandidate[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 3) return [];
  if (remoteCache.has(q)) return remoteCache.get(q)!;
  try {
    const r = await apiFetch(`/api/food/search?q=${encodeURIComponent(q)}`, { signal });
    if (!r.ok) return [];
    const { results } = await r.json();
    remoteCache.set(q, results);
    return results;
  } catch { return []; }
}
