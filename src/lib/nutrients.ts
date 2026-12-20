import type { Entry, Goals, MealKey, Nutrients } from "./types";

export const ZERO: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, satFat: 0, sodium: 0, cholesterol: 0 };

const KEYS = ["calories", "protein", "carbs", "fat", "fiber", "sugar", "satFat", "sodium", "cholesterol"] as const;

export function scale(n: Nutrients, q: number): Nutrients {
  const out = {} as Nutrients;
  for (const k of KEYS) {
    const v = n[k];
    if (v !== undefined) out[k] = v * q;
  }
  return out;
}

export function add(a: Nutrients, b: Nutrients): Nutrients {
  const out = { ...ZERO };
  for (const k of KEYS) out[k] = (a[k] ?? 0) + (b[k] ?? 0);
  return out;
}

export function entryTotal(e: Entry): Nutrients {
  return scale(e.nutrients, e.quantity);
}

export function sumEntries(entries: Entry[]): Nutrients {
  return entries.reduce((acc, e) => add(acc, entryTotal(e)), { ...ZERO });
}

export function byMeal(entries: Entry[]): Record<MealKey, Entry[]> {
  const r: Record<MealKey, Entry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  for (const e of entries) r[e.meal].push(e);
  for (const k of Object.keys(r) as MealKey[]) r[k].sort((a, b) => a.createdAt - b.createdAt);
  return r;
}

export function round(n: number, digits = 0) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function fmtKcal(n: number) {
  return Math.round(n).toLocaleString("en-US");
}

/** "1,262 calories" / "1 calorie": how calories are written everywhere in the UI. */
export function calText(n: number) {
  return `${fmtKcal(n)} ${Math.round(n) === 1 ? "calorie" : "calories"}`;
}

export function fmtGrams(n: number) {
  if (n < 10 && n % 1 !== 0) return `${round(n, 1)}`;
  return `${Math.round(n)}`;
}

/** Calories implied by macros (Atwater). Useful for sanity checks. */
export function macroCalories(n: Pick<Nutrients, "protein" | "carbs" | "fat">) {
  return n.protein * 4 + n.carbs * 4 + n.fat * 9;
}

export type MacroKey = "protein" | "carbs" | "fat" | "fiber";

export const MACROS: { key: MacroKey; label: string; color: string; soft: string }[] = [
  { key: "protein", label: "Protein", color: "var(--c-protein)", soft: "var(--c-protein-soft)" },
  { key: "carbs", label: "Carbs", color: "var(--c-carbs)", soft: "var(--c-carbs-soft)" },
  { key: "fat", label: "Fat", color: "var(--c-fat)", soft: "var(--c-fat-soft)" },
  { key: "fiber", label: "Fiber", color: "var(--c-fiber)", soft: "var(--c-fiber-soft)" },
];

export type MacroPreset = "balanced" | "protein" | "lowcarb";

export const PRESETS: { key: MacroPreset; label: string; note: string; split: [number, number, number] }[] = [
  { key: "balanced", label: "Balanced", note: "30 · 40 · 30", split: [0.3, 0.4, 0.3] },
  { key: "protein", label: "High protein", note: "35 · 35 · 30", split: [0.35, 0.35, 0.3] },
  { key: "lowcarb", label: "Lower carb", note: "35 · 25 · 40", split: [0.35, 0.25, 0.4] },
];

export function goalsFromPreset(calories: number, preset: MacroPreset): Goals {
  const p = PRESETS.find((x) => x.key === preset)!;
  const [pp, cc, ff] = p.split;
  return {
    calories,
    protein: Math.round((calories * pp) / 4 / 5) * 5,
    carbs: Math.round((calories * cc) / 4 / 5) * 5,
    fat: Math.round((calories * ff) / 9),
    fiber: Math.max(21, Math.round((calories / 1000) * 14)),
  };
}

/** Mifflin–St Jeor estimate for a quick baseline. */
export function estimateCalories(opts: {
  age: number;
  heightCm: number;
  weightKg: number;
  sex: "female" | "male";
  activity: number; // multiplier 1.2 – 1.725
  goal: "lose" | "maintain" | "gain";
}) {
  const s = opts.sex === "female" ? -161 : 5;
  const bmr = 10 * opts.weightKg + 6.25 * opts.heightCm - 5 * opts.age + s;
  const tdee = bmr * opts.activity;
  const adj = opts.goal === "lose" ? -400 : opts.goal === "gain" ? 300 : 0;
  return Math.max(1200, Math.round((tdee + adj) / 10) * 10);
}

export function servingText(label: string, quantity: number) {
  if (quantity === 1) return label;
  const q = round(quantity, 2);
  return `${q} × ${label}`;
}
