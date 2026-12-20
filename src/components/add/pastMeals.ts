import { format } from "date-fns";
import { dayTitle, fromKey, shiftKey } from "@/lib/dates";
import type { Entry, MealItem, MealKey } from "@/lib/types";
import { MEALS } from "@/lib/types";

export interface PastMeal { key: string; title: string; subtitle: string; meal: MealKey; items: MealItem[]; date?: string }

const toItem = (e: Entry): MealItem => ({ foodId: e.foodId, name: e.name, brand: e.brand, serving: e.serving, nutrients: e.nutrients, quantity: e.quantity, category: e.category });

/** Unique meal combinations from recent days, most recent first. */
export function recentMealCombos(days: Record<string, Entry[]>, from: string, lookback = 21): PastMeal[] {
  const seen = new Set<string>();
  const out: PastMeal[] = [];
  for (let i = 0; i <= lookback; i++) {
    const d = shiftKey(from, -i);
    const list = days[d] ?? [];
    for (const { key: meal, label } of MEALS) {
      const items = list.filter((e) => e.meal === meal);
      if (!items.length) continue;
      const sig = items.map((e) => e.name.toLowerCase()).sort().join("|");
      if (seen.has(sig)) continue;
      seen.add(sig);
      const when = i === 0 ? "Today" : dayTitle(d) === format(fromKey(d), "EEEE") ? format(fromKey(d), "EEE, MMM d") : dayTitle(d);
      out.push({ key: `${d}:${meal}`, title: items.map((e) => e.name).join(", "), subtitle: `${when} · ${label}`, meal, items: items.map(toItem), date: d });
    }
  }
  return out;
}
