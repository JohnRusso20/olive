/**
 * Lightweight offline parser used by the on-device agent fallback.
 * Turns "2 eggs and a latte for breakfast" into structured items.
 */
import { bestDbMatch, normalize } from "./search";
import type { DbFood } from "./foodDb";
import type { MealKey } from "./types";

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, couple: 2, few: 3, double: 2,
};

const UNITS = ["cups", "cup", "slices", "slice", "pieces", "piece", "oz", "ounces", "g", "grams", "tbsp", "tablespoons", "tsp", "scoops", "scoop", "bowls", "bowl", "glasses", "glass", "plates", "plate", "servings", "serving", "handful", "bars", "bar", "cans", "can", "bottles", "bottle"];

export function detectMeal(text: string): MealKey | undefined {
  const t = normalize(text);
  if (/\b(breakfast|this morning|brunch)\b/.test(t)) return "breakfast";
  if (/\blunch\b/.test(t)) return "lunch";
  if (/\b(dinner|supper|tonight)\b/.test(t)) return "dinner";
  if (/\b(snack|dessert|treat|afternoon)\b/.test(t)) return "snack";
  return undefined;
}

export interface ParsedItem {
  phrase: string;
  quantity: number;
  food: DbFood;
  score: number;
}

function stripMealPhrases(t: string) {
  return t
    .replace(/\b(for|at|during|with my|as a|as)\s+(breakfast|lunch|dinner|supper|brunch|snack|dessert)\b/g, " ")
    .replace(/\b(this morning|tonight|today|earlier|just now|just)\b/g, " ")
    .replace(/\b(i|i ve|i've|ive|we)\s+(had|ate|eaten|drank|got|grabbed|have)\b/g, " ")
    .replace(/\b(had|ate|log|add|track|drank|please|also)\b/g, " ");
}

function parseQuantity(words: string[]): { qty: number; rest: string[]; unitAmount?: number } {
  let qty = 1;
  let i = 0;
  const w0 = words[0];
  if (w0 && /^\d+(\.\d+)?$/.test(w0)) { qty = parseFloat(w0); i = 1; }
  else if (w0 && /^\d+\/\d+$/.test(w0)) { const [a, b] = w0.split("/").map(Number); qty = a / b; i = 1; }
  else if (w0 && NUMBER_WORDS[w0] !== undefined) {
    qty = NUMBER_WORDS[w0]; i = 1;
    if (words[1] === "of") i = 2;
    if (w0 === "a" && (words[1] === "couple" || words[1] === "few")) { qty = NUMBER_WORDS[words[1]]; i = words[2] === "of" ? 3 : 2; }
    if (w0 === "half" && (words[1] === "a" || words[1] === "an")) i = 2;
  }
  // skip a unit word ("2 cups of rice") – quantity is in the unit, treat as servings
  if (words[i] && UNITS.includes(words[i])) { i++; if (words[i] === "of") i++; }
  return { qty, rest: words.slice(i) };
}

export function parseFoods(text: string): ParsedItem[] {
  const cleaned = stripMealPhrases(normalize(text));
  const items: ParsedItem[] = [];
  // Try whole phrase first (e.g. "bagel with cream cheese"), then split
  const segments = cleaned.split(/\s*(?:,|\band\b|\bplus\b|\bthen\b|\+)\s*/).map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    const words = seg.split(" ").filter(Boolean);
    if (!words.length) continue;
    const { qty, rest } = parseQuantity(words);
    const phrase = rest.join(" ");
    if (!phrase) continue;
    const whole = bestDbMatch(phrase);
    if (whole && whole.score >= 0.7) { items.push({ phrase, quantity: qty, food: whole.food, score: whole.score }); continue; }
    // split on "with" for "coffee with oat milk"
    const parts = phrase.split(/\bwith\b/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      parts.forEach((p, idx) => {
        const m = bestDbMatch(p);
        if (m) items.push({ phrase: p, quantity: idx === 0 ? qty : 1, food: m.food, score: m.score });
      });
    } else if (whole) {
      items.push({ phrase, quantity: qty, food: whole.food, score: whole.score });
    }
  }
  return items;
}
