import { FOOD_DB, type DbFood } from "./foodDb";
import type { Food, FoodCandidate, FoodCategory } from "./types";

export const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const STOP = new Set(["a", "an", "the", "of", "with", "and", "some", "my", "fresh"]);

const stem = (t: string) => (t.length > 4 && t.endsWith("es") && !t.endsWith("ses") ? t.slice(0, -2) : t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t);

export const tokens = (s: string) => normalize(s).split(" ").filter((t) => t && !STOP.has(t)).map(stem);

function lev1(a: string, b: string) {
  // true if edit distance <= 1
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Score 0..1 of how well `query` matches a name and its aliases. */
export function matchScore(query: string, name: string, aliases: string[] = []): number {
  const q = tokens(query);
  if (!q.length) return 0;
  const nq = normalize(query);
  let best = 0;
  for (const cand of [name, ...aliases]) {
    const nc = normalize(cand);
    if (nc === nq) return 1;
    const ct = tokens(cand);
    if (!ct.length) continue;
    let s = 0;
    for (const t of q) {
      let ts = 0;
      for (const c of ct) {
        if (c === t) ts = Math.max(ts, 1);
        else if (c.startsWith(t) && t.length >= 2) ts = Math.max(ts, 0.8);
        else if (t.length > 4 && lev1(c, t)) ts = Math.max(ts, 0.7);
        else if (c.includes(t) && t.length >= 3) ts = Math.max(ts, 0.5);
      }
      s += ts;
    }
    // coverage of query + penalty for long candidate names
    let score = (s / q.length) * (0.75 + 0.25 * Math.min(1, q.length / ct.length));
    if (nc.startsWith(nq)) score = Math.max(score, 0.9);
    best = Math.max(best, cand === name ? score : score * 0.96);
  }
  return best;
}

export function searchLocalDb(query: string, limit = 12): DbFood[] {
  if (!query.trim()) return [];
  return FOOD_DB.map((f) => ({ f, s: matchScore(query, f.name, f.aliases) }))
    .filter((x) => x.s >= 0.45)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.f);
}

export function searchLibrary(query: string, foods: Food[], limit = 10): Food[] {
  if (!query.trim()) return [...foods].sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, limit);
  return foods
    .map((f) => ({ f, s: matchScore(query, f.name, f.brand ? [`${f.brand} ${f.name}`] : []) }))
    .filter((x) => x.s >= 0.45)
    .sort((a, b) => b.s - a.s + (Math.log1p(b.f.useCount) - Math.log1p(a.f.useCount)) * 0.03)
    .slice(0, limit)
    .map((x) => x.f);
}

export function bestDbMatch(query: string): { food: DbFood; score: number } | null {
  let best: { food: DbFood; score: number } | null = null;
  for (const f of FOOD_DB) {
    const s = matchScore(query, f.name, f.aliases);
    if (!best || s > best.score) best = { food: f, score: s };
  }
  return best && best.score >= 0.55 ? best : null;
}

export const foodToCandidate = (f: Food): FoodCandidate => ({
  key: `lib:${f.id}`, name: f.name, brand: f.brand, serving: f.serving, nutrients: f.nutrients,
  source: f.source, category: f.category, barcode: f.barcode, foodId: f.id,
});

const CATEGORY_WORDS: [FoodCategory, string[]][] = [
  ["coffee", ["latte", "coffee", "espresso", "cappuccino", "mocha", "macchiato", "matcha", "chai", "americano", "cold brew"]],
  ["drink", ["juice", "smoothie", "soda", "water", "wine", "beer", "cocktail", "tea", "kombucha", "shake", "milk"]],
  ["salad", ["salad"]],
  ["soup", ["soup", "ramen", "pho", "broth", "stew", "chili"]],
  ["sweet", ["cake", "cookie", "chocolate", "ice cream", "gelato", "donut", "brownie", "pie", "candy", "dessert", "macaron", "tart", "pastry"]],
  ["bakery", ["bread", "toast", "bagel", "croissant", "muffin", "sandwich", "pancake", "waffle", "bun", "roll"]],
  ["seafood", ["salmon", "tuna", "shrimp", "fish", "sushi", "cod", "crab", "lobster", "poke"]],
  ["egg", ["egg", "omelet", "omelette", "frittata", "quiche"]],
  ["dairy", ["yogurt", "cheese", "cottage", "kefir"]],
  ["fruit", ["apple", "banana", "berr", "orange", "mango", "grape", "melon", "peach", "pear", "fruit", "avocado", "acai"]],
  ["vegetable", ["broccoli", "spinach", "kale", "carrot", "pepper", "veg", "potato", "zucchini", "asparagus", "greens", "tomato"]],
  ["nuts", ["almond", "walnut", "cashew", "peanut", "nut", "seed", "pistachio"]],
  ["legume", ["bean", "lentil", "chickpea", "hummus", "tofu", "tempeh", "edamame"]],
  ["grain", ["rice", "oat", "quinoa", "pasta", "granola", "cereal", "noodle"]],
  ["protein", ["chicken", "beef", "steak", "turkey", "pork", "bacon", "sausage", "lamb"]],
  ["snack", ["chip", "cracker", "popcorn", "pretzel", "bar", "jerky"]],
];

export function inferCategory(name: string): FoodCategory {
  const n = normalize(name);
  for (const [cat, words] of CATEGORY_WORDS) if (words.some((w) => n.includes(w))) return cat;
  return "dish";
}
