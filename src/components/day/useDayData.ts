"use client";
import { useMemo } from "react";
import { shiftKey } from "@/lib/dates";
import { byMeal, sumEntries } from "@/lib/nutrients";
import type { Entry, MealKey } from "@/lib/types";
import { useDay, useOlive } from "@/store/useOlive";

export function useDayData(date: string) {
  const entries = useDay(date);
  return useMemo(() => {
    const meals = byMeal(entries);
    return {
      entries,
      totals: sumEntries(entries),
      meals,
      mealTotals: Object.fromEntries((Object.keys(meals) as MealKey[]).map((k) => [k, sumEntries(meals[k])])) as Record<MealKey, ReturnType<typeof sumEntries>>,
    };
  }, [entries]);
}

/** The most recent previous day that has this meal logged (for "same as Tuesday"). */
export function usePreviousMeal(date: string, meal: MealKey): { date: string; entries: Entry[] } | null {
  const days = useOlive((s) => s.days);
  return useMemo(() => {
    for (let i = 1; i <= 30; i++) {
      const d = shiftKey(date, -i);
      const list = (days[d] ?? []).filter((e) => e.meal === meal);
      if (list.length) return { date: d, entries: list };
    }
    return null;
  }, [days, date, meal]);
}
