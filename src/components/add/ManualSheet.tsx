"use client";
import { useRef, useState } from "react";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { fmtKcal, macroCalories } from "@/lib/nutrients";
import { inferCategory } from "@/lib/search";
import { MEALS, type MealKey, type Nutrients } from "@/lib/types";
import { useOlive } from "@/store/useOlive";
import { useUI, type SheetSpec } from "@/store/useUI";
import { FoodImage } from "../food/FoodImage";
import { Pressable } from "../ui/Pressable";
import { Segmented } from "../ui/Segmented";
import { Sheet, SheetTitle } from "../ui/Sheet";
import { NutritionEditor } from "./NutritionEditor";

/** Create a custom food. It's saved to the library automatically on log. */
export function ManualSheet({ id, depth, spec }: { id: string; depth: number; spec: Extract<SheetSpec, { type: "manual" }> }) {
  const [name, setName] = useState(spec.name ?? "");
  const [serving, setServing] = useState("1 serving");
  const [grams, setGrams] = useState("");
  const [meal, setMeal] = useState<MealKey>(spec.meal);
  const [n, setN] = useState<Nutrients>({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const logFood = useOlive((s) => s.logFood);
  const removeEntry = useOlive((s) => s.removeEntry);
  const ui = useUI();
  const cta = useRef<HTMLButtonElement>(null);
  const valid = name.trim().length > 1 && n.calories > 0;
  const implied = macroCalories(n);

  const add = () => {
    if (!valid) return;
    haptic("success");
    const e = logFood(
      { key: `manual:${name}`, name: name.trim(), serving: { label: serving || "1 serving", grams: grams ? +grams : undefined }, nutrients: n, source: "manual", category: inferCategory(name) },
      { date: spec.date, meal },
    );
    if (cta.current) fx.emit("fly", { from: cta.current.getBoundingClientRect(), foodName: e.name, category: e.category });
    ui.closeAll();
    ui.toast(`Added ${e.name}`, { label: "Undo", run: () => removeEntry(e.date, e.id) });
  };

  return (
    <Sheet id={id} depth={depth} header={<SheetTitle title="New food" subtitle="Custom" />}>
      <div className="scroll-y flex-1 px-5 pb-32">
        <div className="flex items-center gap-4">
          <FoodImage name={name || "Food"} category={inferCategory(name)} className="h-20 w-20 shrink-0 rounded-[22px]" noGenerate />
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. Mom’s lasagna" className="field font-display w-full px-4 py-3 text-[24px]" data-testid="manual-name" />
        </div>
        <div className="mt-3 grid grid-cols-[1fr_110px] gap-2">
          <input value={serving} onChange={(e) => setServing(e.target.value)} placeholder="Serving (1 cup)" className="field px-4 py-3 text-[15px]" />
          <input value={grams} onChange={(e) => setGrams(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="grams" className="field num px-4 py-3 text-[15px]" />
        </div>
        <div className="mt-4"><Segmented id={`man-${id}`} size="sm" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: m.short }))} /></div>
        <div className="card mt-4 px-4 py-2" data-testid="manual-nutrition">
          <NutritionEditor nutrients={n} onChange={setN} editable />
        </div>
        {implied > 0 && Math.abs(implied - n.calories) > Math.max(40, n.calories * 0.2) && (
          <button onClick={() => setN({ ...n, calories: Math.round(implied) })} className="mt-3 w-full text-center text-[12.5px] text-ink-3">
            Macros add up to about {fmtKcal(implied)} kcal — <span className="font-medium text-ink-2 underline">use that</span>
          </button>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 px-5 pt-6" style={{ paddingBottom: "calc(var(--safe-bottom) + 18px)", background: "linear-gradient(180deg, transparent, rgb(250 244 239) 40%)" }}>
        <Pressable ref={cta} disabled={!valid} onClick={add} className="btn-ink h-[54px] w-full rounded-full text-[15.5px] font-medium disabled:opacity-40" data-testid="manual-add">
          Add {n.calories ? `· ${fmtKcal(n.calories)} kcal` : ""}
        </Pressable>
      </div>
    </Sheet>
  );
}
