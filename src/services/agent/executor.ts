"use client";
/** Executes agent tool calls against the local store. Returns JSON for the model + receipts for the UI. */
import { shiftKey } from "@/lib/dates";
import { fx } from "@/lib/fx";
import { entryTotal, fmtKcal, round, sumEntries } from "@/lib/nutrients";
import { inferCategory } from "@/lib/search";
import type { ActionReceipt, Entry, FoodCandidate, MealKey, Nutrients } from "@/lib/types";
import { MEALS } from "@/lib/types";
import { searchOnDevice, searchRemote } from "../nutritionSearch";
import { useOlive } from "@/store/useOlive";

const candidates = new Map<string, FoodCandidate>();
let seq = 0;
const register = (c: FoodCandidate) => { const id = `c${++seq}`; candidates.set(id, c); return id; };

const mealLabel = (m: MealKey) => MEALS.find((x) => x.key === m)!.label;

const brief = (id: string, c: FoodCandidate) => ({
  candidate_id: id, name: c.name, brand: c.brand, serving: c.serving.label, grams: c.serving.grams,
  calories: Math.round(c.nutrients.calories), protein: round(c.nutrients.protein, 1), carbs: round(c.nutrients.carbs, 1),
  fat: round(c.nutrients.fat, 1), fiber: round(c.nutrients.fiber, 1), source: c.source === "local" ? "database" : c.source,
});

type Input = Record<string, unknown>;
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : undefined);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const isMeal = (v: unknown): v is MealKey => v === "breakfast" || v === "lunch" || v === "dinner" || v === "snack";

function nutrientsFrom(i: Input, base?: Nutrients): Nutrients | undefined {
  const n: Nutrients = {
    calories: num(i.calories) ?? base?.calories ?? NaN,
    protein: num(i.protein) ?? base?.protein ?? 0,
    carbs: num(i.carbs) ?? base?.carbs ?? 0,
    fat: num(i.fat) ?? base?.fat ?? 0,
    fiber: num(i.fiber) ?? base?.fiber ?? 0,
    sugar: num(i.sugar) ?? base?.sugar,
    satFat: num(i.sat_fat) ?? base?.satFat,
    sodium: num(i.sodium) ?? base?.sodium,
  };
  return isNaN(n.calories) ? undefined : n;
}

function findEntry(id: string): Entry | undefined {
  for (const list of Object.values(useOlive.getState().days)) {
    const e = list.find((x) => x.id === id);
    if (e) return e;
  }
}

function dayBrief(date: string) {
  const s = useOlive.getState();
  const entries = s.days[date] ?? [];
  const t = sumEntries(entries);
  return {
    date,
    totals: { calories: Math.round(t.calories), protein: round(t.protein), carbs: round(t.carbs), fat: round(t.fat), fiber: round(t.fiber) },
    remaining_calories: Math.round(s.goals.calories - t.calories),
    entries: entries.map((e) => ({ entry_id: e.id, meal: e.meal, name: e.name, serving: e.serving.label, quantity: e.quantity, calories: Math.round(entryTotal(e).calories) })),
  };
}

export interface ToolOutcome { result: unknown; receipts: ActionReceipt[]; isError?: boolean }

export async function executeTool(name: string, input: Input, viewDate: string): Promise<ToolOutcome> {
  const store = useOlive.getState();
  try {
    switch (name) {
      case "search_foods": {
        const q = str(input.query) ?? "";
        const local = searchOnDevice(q, Object.values(store.foods));
        const remote = await Promise.race([searchRemote(q), new Promise<FoodCandidate[]>((r) => setTimeout(() => r([]), 4500))]);
        const all = [...local.library, ...local.database.slice(0, 5), ...remote.slice(0, 6)].slice(0, 12);
        return { result: { results: all.map((c) => brief(register(c), c)) }, receipts: [] };
      }
      case "search_history": {
        const q = (str(input.query) ?? "").toLowerCase();
        const back = Math.min(90, num(input.days_back) ?? 14);
        const out: unknown[] = [];
        for (let i = 0; i <= back; i++) {
          const d = shiftKey(viewDate, -i);
          for (const e of store.days[d] ?? []) {
            if (q && !e.name.toLowerCase().includes(q) && !(e.brand ?? "").toLowerCase().includes(q)) continue;
            const c: FoodCandidate = { key: e.foodId, name: e.name, brand: e.brand, serving: e.serving, nutrients: e.nutrients, source: "manual", category: e.category, foodId: e.foodId };
            out.push({ date: d, meal: e.meal, entry_id: e.id, quantity: e.quantity, ...brief(register(c), c) });
          }
          if (out.length > 60) break;
        }
        return { result: { entries: out, saved_meals: Object.values(store.savedMeals).map((m) => ({ name: m.name, items: m.items.map((i) => i.name) })) }, receipts: [] };
      }
      case "get_day":
        return { result: dayBrief(str(input.date) ?? viewDate), receipts: [] };

      case "log_foods": {
        const date = str(input.date) ?? viewDate;
        const meal = isMeal(input.meal) ? input.meal : "snack";
        const items = Array.isArray(input.items) ? (input.items as Input[]) : [];
        const logged: Entry[] = [];
        for (const it of items) {
          const cid = str(it.candidate_id);
          let c = cid ? candidates.get(cid) : undefined;
          if (!c) {
            const n = nutrientsFrom(it);
            const nm = str(it.name);
            if (!n || !nm) continue;
            c = { key: `agent:${nm}`, name: nm, brand: str(it.brand), serving: { label: str(it.serving_label) ?? "1 serving", grams: num(it.grams) }, nutrients: n, source: "agent", category: inferCategory(nm) };
          }
          logged.push(store.logFood(c, { date, meal, quantity: num(it.quantity) ?? 1 }));
        }
        if (!logged.length) return { result: { error: "No valid items. Provide candidate_id, or name + serving_label + calories/protein/carbs/fat/fiber." }, receipts: [], isError: true };
        fx.emit("splash", { strength: 1 });
        const kcal = logged.reduce((a, e) => a + entryTotal(e).calories, 0);
        return {
          result: { logged: logged.map((e) => ({ entry_id: e.id, name: e.name, calories: Math.round(entryTotal(e).calories) })), day: dayBrief(date) },
          receipts: [{ kind: "added", label: `${mealLabel(meal)} · +${fmtKcal(kcal)} kcal`, detail: logged.map((e) => e.name).join(", "), entryIds: logged.map((e) => e.id), date }],
        };
      }
      case "update_entry": {
        const id = str(input.entry_id) ?? "";
        const e = findEntry(id);
        if (!e) return { result: { error: "entry not found" }, receipts: [], isError: true };
        const patch: Partial<Entry> = {};
        if (num(input.quantity) !== undefined) patch.quantity = num(input.quantity);
        if (isMeal(input.meal)) patch.meal = input.meal;
        if (str(input.name)) patch.name = str(input.name);
        if (["calories", "protein", "carbs", "fat", "fiber", "sugar", "sat_fat", "sodium"].some((k) => num(input[k]) !== undefined)) patch.nutrients = nutrientsFrom(input, e.nutrients);
        store.updateEntry(e.date, id, patch);
        return { result: { ok: true, day: dayBrief(e.date) }, receipts: [{ kind: "updated", label: `Updated ${e.name}`, entryIds: [id], date: e.date, before: e }] };
      }
      case "remove_entries": {
        const ids = Array.isArray(input.entry_ids) ? (input.entry_ids as string[]) : [];
        const removed: Entry[] = [];
        for (const id of ids) { const e = findEntry(id); if (e) { store.removeEntry(e.date, id); removed.push(e); } }
        if (!removed.length) return { result: { error: "no matching entries" }, receipts: [], isError: true };
        return { result: { removed: removed.length, day: dayBrief(removed[0].date) }, receipts: [{ kind: "removed", label: `Removed ${removed.length === 1 ? removed[0].name : `${removed.length} items`}`, removed, date: removed[0].date }] };
      }
      case "copy_meal": {
        const from = str(input.from_date) ?? shiftKey(viewDate, -1);
        const fm = isMeal(input.from_meal) ? input.from_meal : "breakfast";
        const tm = isMeal(input.to_meal) ? input.to_meal : fm;
        const added = store.copyMeal(from, fm, viewDate, tm);
        if (!added.length) return { result: { error: `Nothing logged for ${fm} on ${from}` }, receipts: [], isError: true };
        fx.emit("splash", { strength: 1 });
        const kcal = added.reduce((a, e) => a + entryTotal(e).calories, 0);
        return {
          result: { copied: added.map((e) => e.name), day: dayBrief(viewDate) },
          receipts: [{ kind: "copied", label: `${mealLabel(tm)} · +${fmtKcal(kcal)} kcal`, detail: added.map((e) => e.name).join(", "), entryIds: added.map((e) => e.id), date: viewDate }],
        };
      }
      case "set_goals": {
        const patch: Record<string, number> = {};
        for (const k of ["calories", "protein", "carbs", "fat", "fiber"]) { const v = num(input[k]); if (v !== undefined && v > 0) patch[k] = Math.round(v); }
        store.setGoals(patch);
        return { result: { goals: useOlive.getState().goals }, receipts: [{ kind: "goals", label: "Goals updated", detail: Object.entries(patch).map(([k, v]) => `${k} ${v}`).join(" · ") }] };
      }
    }
    return { result: { error: `unknown tool ${name}` }, receipts: [], isError: true };
  } catch (e) {
    return { result: { error: e instanceof Error ? e.message : "tool failed" }, receipts: [], isError: true };
  }
}

/** Undo the change a receipt describes. */
export function undoReceipt(r: ActionReceipt) {
  const s = useOlive.getState();
  if ((r.kind === "added" || r.kind === "copied") && r.entryIds && r.date) r.entryIds.forEach((id) => s.removeEntry(r.date!, id));
  if (r.kind === "removed" && r.removed) s.restoreEntries(r.removed);
  if (r.kind === "updated" && r.before) s.restoreEntries([r.before]);
}
