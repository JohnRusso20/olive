"use client";
/**
 * On-device fallback for Olive when no model key is configured. Handles the
 * common intents (log, summary, suggestions, remove, copy) with the local DB.
 */
import { shiftKey, mealForTime } from "@/lib/dates";
import { fx } from "@/lib/fx";
import { FOOD_DB } from "@/lib/foodDb";
import { detectMeal, parseFoods } from "@/lib/nlp";
import { entryTotal, fmtKcal, round, sumEntries } from "@/lib/nutrients";
import { matchScore, normalize } from "@/lib/search";
import { MEALS, type ActionReceipt, type MealKey } from "@/lib/types";
import { useOlive } from "@/store/useOlive";

/** "2 eggs", "1.5 × oat latte", "salmon" — good-enough English for receipts. */
function countPhrase(q: number, name: string) {
  if (q === 1) return name;
  if (!Number.isInteger(q) || /[()]|\b(with|and|of)\b/.test(name)) return `${round(q, 2)} × ${name}`;
  const plural = /(s|x|ch|sh)$/.test(name) ? (name.endsWith("s") ? name : `${name}es`) : /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`;
  return `${q} ${plural}`;
}

const label = (m: MealKey) => MEALS.find((x) => x.key === m)!.label.toLowerCase();
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function summary(date: string) {
  const s = useOlive.getState();
  const t = sumEntries(s.days[date] ?? []);
  const left = s.goals.calories - t.calories;
  const pLeft = s.goals.protein - t.protein;
  if (!t.calories) return `Nothing logged yet — you have the full ${fmtKcal(s.goals.calories)} kcal to work with. Tell me what you've had and I'll add it.`;
  const kcal = left >= 0 ? `${fmtKcal(left)} kcal left` : `${fmtKcal(-left)} kcal over, which is completely okay`;
  const prot = pLeft > 5 ? ` and ${Math.round(pLeft)} g protein to go` : ", and you've hit your protein 💪";
  return `You're at ${fmtKcal(t.calories)} kcal — ${kcal}${left >= 0 ? prot : ""}.`;
}

function suggest(date: string) {
  const s = useOlive.getState();
  const t = sumEntries(s.days[date] ?? []);
  const left = Math.max(150, s.goals.calories - t.calories);
  const pLeft = s.goals.protein - t.protein;
  const pool = FOOD_DB.filter((f) => f.nutrients.calories <= left && f.nutrients.calories >= Math.min(150, left * 0.25) && !["sauce", "drink"].includes(f.category ?? ""));
  const scored = pool.map((f) => ({ f, s: (pLeft > 20 ? f.nutrients.protein / Math.max(50, f.nutrients.calories) * 20 : 1) + Math.random() * 0.6 })).sort((a, b) => b.s - a.s);
  const ideas = scored.slice(0, 3).map((x) => `${x.f.name.toLowerCase()} (~${fmtKcal(x.f.nutrients.calories)} kcal${pLeft > 20 ? `, ${Math.round(x.f.nutrients.protein)} g protein` : ""})`);
  return `With about ${fmtKcal(left)} kcal${pLeft > 20 ? ` and ${Math.round(pLeft)} g protein` : ""} to go, maybe ${ideas.slice(0, -1).join(", ")} or ${ideas[ideas.length - 1]}?`;
}

export function offlineAgent(date: string, text: string): { text: string; receipts: ActionReceipt[] } {
  const s = useOlive.getState();
  const t = normalize(text);
  const name = s.profile.name;

  if (!t || /^(hi|hey|hello|yo|morning|good (morning|afternoon|evening))\b/.test(t)) {
    return { text: `${pick(["Hi", "Hey", "Hello"])}${name ? ` ${name}` : ""}! ${summary(date)}`, receipts: [] };
  }
  if (/\b(how am i|how m i|how s my|left|remaining|summary|status|total|so far)\b/.test(t)) return { text: summary(date), receipts: [] };
  if (/\b(what should|suggest|idea|recommend|hungry|craving|what can i)\b/.test(t)) return { text: suggest(date), receipts: [] };

  if (/\b(remove|delete|undo|take off|didn t have|didnt have)\b/.test(t)) {
    const entries = s.days[date] ?? [];
    const rest = t.replace(/\b(remove|delete|undo|take off|the|my|from|didn t have|didnt have)\b/g, " ").trim();
    let target = entries[entries.length - 1];
    if (rest && !/^(that|it|last|last one)$/.test(rest)) {
      const best = entries.map((e) => ({ e, sc: matchScore(rest, e.name) })).sort((a, b) => b.sc - a.sc)[0];
      target = best && best.sc > 0.45 ? best.e : (undefined as never);
    }
    if (!target) return { text: "I couldn't find that on today's list — you can also swipe an item left to remove it.", receipts: [] };
    s.removeEntry(date, target.id);
    return { text: `Done — removed ${target.name.toLowerCase()}.`, receipts: [{ kind: "removed", label: `Removed ${target.name}`, removed: [target], date }] };
  }

  const meal = detectMeal(text);
  if (/\b(same|again|usual|yesterday s|yesterdays|repeat)\b/.test(t)) {
    const m = meal ?? mealForTime();
    for (let i = 1; i <= 14; i++) {
      const d = shiftKey(date, -i);
      if ((s.days[d] ?? []).some((e) => e.meal === m)) {
        const added = s.copyMeal(d, m, date, m);
        fx.emit("splash", { strength: 1 });
        const kcal = added.reduce((a, e) => a + entryTotal(e).calories, 0);
        return {
          text: `Copied your ${label(m)} from ${i === 1 ? "yesterday" : `${i} days ago`} — ${fmtKcal(kcal)} kcal. Tap any item to tweak it.`,
          receipts: [{ kind: "copied", label: `${MEALS.find((x) => x.key === m)!.label} · +${fmtKcal(kcal)} kcal`, detail: added.map((e) => e.name).join(", "), entryIds: added.map((e) => e.id), date }],
        };
      }
    }
  }

  const items = parseFoods(text);
  if (items.length) {
    const m = meal ?? mealForTime();
    const added = items.map((i) => s.logFood(i.food, { date, meal: m, quantity: i.quantity }));
    fx.emit("splash", { strength: 1 });
    const kcal = added.reduce((a, e) => a + entryTotal(e).calories, 0);
    const after = sumEntries(useOlive.getState().days[date] ?? []);
    const left = s.goals.calories - after.calories;
    const names = added.map((e) => countPhrase(e.quantity, e.name.toLowerCase()));
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
    return {
      text: `${pick(["Got it", "Lovely", "Added", "Logged"])} — ${list} to ${label(m)}, ${fmtKcal(kcal)} kcal. ${left >= 0 ? `${fmtKcal(left)} left for the day.` : `That puts you ${fmtKcal(-left)} over — no stress.`}`,
      receipts: [{ kind: "added", label: `${MEALS.find((x) => x.key === m)!.label} · +${fmtKcal(kcal)} kcal`, detail: added.map((e) => e.name).join(", "), entryIds: added.map((e) => e.id), date }],
    };
  }
  return {
    text: "Hmm, I didn't catch a food there. Try something like “two eggs and a latte for breakfast”, or tap + to search.",
    receipts: [],
  };
}
