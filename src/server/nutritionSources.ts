import "server-only";
import { env } from "./env";
import type { FoodCandidate, Nutrients } from "@/lib/types";

const OFF_UA = "Olive/1.0 (personal calorie tracker; https://github.com)";
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : typeof v === "string" && v.trim() && isFinite(+v) ? +v : undefined);
const r1 = (n: number) => Math.round(n * 10) / 10;

function scaleTo(per100: Partial<Nutrients>, grams: number): Nutrients {
  const f = grams / 100;
  const g = (k: keyof Nutrients) => (per100[k] !== undefined ? r1(per100[k]! * f) : undefined);
  return {
    calories: Math.round((per100.calories ?? 0) * f),
    protein: g("protein") ?? 0, carbs: g("carbs") ?? 0, fat: g("fat") ?? 0, fiber: g("fiber") ?? 0,
    sugar: g("sugar"), satFat: g("satFat"), sodium: per100.sodium !== undefined ? Math.round(per100.sodium * f) : undefined,
    cholesterol: per100.cholesterol !== undefined ? Math.round(per100.cholesterol * f) : undefined,
  };
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s|-)\S/g, (m) => m.toUpperCase());

/* ---------- Open Food Facts ---------- */

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string>;
}

export function offToCandidate(p: OffProduct): FoodCandidate | null {
  const n = p.nutriments ?? {};
  const name = (p.product_name_en || p.product_name || "").trim();
  if (!name) return null;
  const kcal100 = num(n["energy-kcal_100g"]) ?? (num(n["energy_100g"]) !== undefined ? num(n["energy_100g"])! / 4.184 : undefined);
  if (kcal100 === undefined) return null;
  const per100: Partial<Nutrients> = {
    calories: kcal100,
    protein: num(n["proteins_100g"]), carbs: num(n["carbohydrates_100g"]), fat: num(n["fat_100g"]),
    fiber: num(n["fiber_100g"]), sugar: num(n["sugars_100g"]), satFat: num(n["saturated-fat_100g"]),
    sodium: num(n["sodium_100g"]) !== undefined ? num(n["sodium_100g"])! * 1000 : undefined,
  };
  const sq = num(p.serving_quantity);
  const grams = sq && sq > 0 ? sq : 100;
  return {
    key: `off:${p.code ?? name}`,
    name: titleCase(name),
    brand: p.brands?.split(",")[0]?.trim() || undefined,
    serving: { label: sq ? p.serving_size || `${grams} g` : "100 g", grams },
    nutrients: scaleTo(per100, grams),
    source: "off",
    barcode: p.code,
  };
}

const OFF_FIELDS = "code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments";

export async function offBarcode(code: string): Promise<FoodCandidate | null> {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`, {
    headers: { "user-agent": OFF_UA }, signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  if (json.status !== 1 || !json.product) return null;
  return offToCandidate({ ...json.product, code });
}

export async function offSearch(q: string): Promise<FoodCandidate[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=12&fields=${OFF_FIELDS}`;
  const res = await fetch(url, { headers: { "user-agent": OFF_UA }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) return [];
  const json = await res.json();
  return ((json.products ?? []) as OffProduct[]).map(offToCandidate).filter(Boolean) as FoodCandidate[];
}

/* ---------- USDA FoodData Central ---------- */

interface FdcFood {
  fdcId: number;
  description: string;
  brandName?: string;
  brandOwner?: string;
  dataType?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  householdServingFullText?: string;
  foodNutrients?: { nutrientNumber?: string; nutrientId?: number; value?: number; unitName?: string }[];
}

const FDC_MAP: Record<string, keyof Nutrients> = {
  "208": "calories", "203": "protein", "205": "carbs", "204": "fat", "291": "fiber",
  "269": "sugar", "606": "satFat", "307": "sodium", "601": "cholesterol",
};

export async function usdaSearch(q: string): Promise<FoodCandidate[]> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${env.usdaKey}&query=${encodeURIComponent(q)}&pageSize=12&dataType=${encodeURIComponent("Foundation,SR Legacy,Survey (FNDDS),Branded")}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return [];
  const json = await res.json();
  return ((json.foods ?? []) as FdcFood[]).map((f) => {
    const per100: Partial<Nutrients> = {};
    for (const n of f.foodNutrients ?? []) {
      const k = FDC_MAP[n.nutrientNumber ?? ""];
      if (k && typeof n.value === "number") per100[k] = n.value;
    }
    if (per100.calories === undefined) return null;
    const branded = f.dataType === "Branded" && f.servingSize && /^g|ml$/i.test(f.servingSizeUnit ?? "");
    const grams = branded ? f.servingSize! : 100;
    return {
      key: `usda:${f.fdcId}`,
      name: titleCase(f.description.replace(/,\s*(raw|NFS)$/i, "")),
      brand: f.brandName || (f.dataType === "Branded" ? f.brandOwner : undefined) || undefined,
      serving: { label: branded ? f.householdServingFullText || `${grams} g` : "100 g", grams },
      nutrients: scaleTo(per100, grams),
      source: "usda",
    } satisfies FoodCandidate;
  }).filter(Boolean) as FoodCandidate[];
}

export async function remoteSearch(q: string): Promise<FoodCandidate[]> {
  const [usda, off] = await Promise.allSettled([usdaSearch(q), offSearch(q)]);
  const a = usda.status === "fulfilled" ? usda.value : [];
  const b = off.status === "fulfilled" ? off.value : [];
  // interleave, de-dupe by name+brand
  const seen = new Set<string>();
  const out: FoodCandidate[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    for (const c of [a[i], b[i]]) {
      if (!c) continue;
      const k = `${c.name}|${c.brand ?? ""}`.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
  }
  return out.slice(0, 16);
}
