"use client";
import { shiftKey, todayKey } from "@/lib/dates";
import { FOOD_DB } from "@/lib/foodDb";
import type { MealKey } from "@/lib/types";
import { useOlive } from "@/store/useOlive";

const MENU: Record<MealKey, string[][]> = {
  breakfast: [["Greek yogurt, nonfat", "Mixed berries", "Granola"], ["Avocado toast", "Fried egg", "Latte"], ["Oatmeal", "Banana", "Almond butter"], ["Scrambled eggs", "Sourdough bread", "Oat milk latte"], ["Overnight oats", "Cold brew"]],
  lunch: [["Grilled chicken salad", "Sourdough bread"], ["Poke bowl"], ["Grain bowl", "Sparkling water"], ["Turkey sandwich", "Apple"], ["Chicken burrito bowl"], ["Lentil soup", "Side salad"]],
  dinner: [["Salmon", "Quinoa", "Asparagus"], ["Spaghetti bolognese", "Side salad", "Red wine"], ["Chicken stir-fry with rice"], ["Margherita pizza", "Side salad"], ["Chicken tacos", "Guacamole"], ["Pad thai"]],
  snack: [["Apple & peanut butter"], ["Dark chocolate"], ["Protein bar"], ["Hummus", "Baby carrots"], ["Gelato"], ["Almonds"], ["Matcha latte"]],
};

/** Fill the previous weeks with plausible days so the calendar & history have life. */
export function seedSampleDays(days = 24) {
  const s = useOlive.getState();
  const byName = new Map(FOOD_DB.map((f) => [f.name, f]));
  const today = todayKey();
  for (let i = days; i >= 1; i--) {
    const date = shiftKey(today, -i);
    if ((s.days[date] ?? []).length) continue;
    if (Math.random() < 0.12) continue; // a few unlogged days feel real
    for (const meal of ["breakfast", "lunch", "dinner", "snack"] as MealKey[]) {
      if (meal === "snack" && Math.random() < 0.35) continue;
      const pickList = MENU[meal];
      const set = pickList[(i * 7 + meal.length * 3 + Math.floor(Math.random() * 3)) % pickList.length];
      for (const name of set) {
        const f = byName.get(name);
        if (f) useOlive.getState().logFood(f, { date, meal, quantity: Math.random() < 0.15 ? 1.5 : 1 });
      }
    }
  }
}
