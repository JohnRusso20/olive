"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { MACROS, fmtKcal, round, scale } from "@/lib/nutrients";
import { MEALS, type MealKey, type Nutrients } from "@/lib/types";
import { usePhotoUrl } from "@/services/photos";
import { useOlive } from "@/store/useOlive";
import { useUI, type SheetSpec } from "@/store/useUI";
import { FoodImage } from "../food/FoodImage";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { ChevronDown, Heart, Minus, Plus, Trash } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Scrubber } from "../ui/Scrubber";
import { Segmented } from "../ui/Segmented";
import { Sheet } from "../ui/Sheet";
import { NutritionEditor } from "./NutritionEditor";

const SOURCE: Record<string, string> = { local: "Olive pantry", usda: "USDA", off: "Open Food Facts", photo: "Photo estimate", manual: "Your food", agent: "Estimated by Olive" };

type Spec = Extract<SheetSpec, { type: "food" }>;

/** Food detail: hero image, portion ruler, meal, and full (editable) nutrition. */
export function FoodSheet({ id, depth, spec }: { id: string; depth: number; spec: Spec }) {
  const { candidate, entry } = spec;
  const [qty, setQty] = useState(entry?.quantity ?? 1);
  const [meal, setMeal] = useState<MealKey>(entry?.meal ?? spec.meal);
  const [nutrients, setNutrients] = useState<Nutrients>(entry?.nutrients ?? candidate.nutrients);
  const [name, setName] = useState(entry?.name ?? candidate.name);
  const [editing, setEditing] = useState(false);
  const [showFacts, setShowFacts] = useState(false);
  const [showPhoto, setShowPhoto] = useState(false);
  const cta = useRef<HTMLButtonElement>(null);
  const photoUrl = usePhotoUrl(spec.photoId);

  const s = useOlive();
  const ui = useUI();
  const libFood = candidate.foodId ? s.foods[candidate.foodId] : undefined;
  const total = scale(nutrients, qty);
  const grams = candidate.serving.grams ? Math.round(candidate.serving.grams * qty) : undefined;
  const mealLabel = MEALS.find((m) => m.key === meal)!.label;

  const save = () => {
    haptic("success");
    if (entry) {
      s.updateEntry(entry.date, entry.id, { quantity: qty, meal, nutrients, name });
      if (editing && entry.foodId) s.updateFood(entry.foodId, { nutrients, name });
      ui.close(id);
      ui.toast("Saved");
      return;
    }
    const e = s.logFood({ ...candidate, name, nutrients }, { date: spec.date, meal, quantity: qty, photoId: spec.photoId });
    if (cta.current) fx.emit("fly", { from: cta.current.getBoundingClientRect(), foodName: e.name, category: e.category });
    ui.closeAll();
    ui.toast(`Added to ${mealLabel}`, { label: "Undo", run: () => s.removeEntry(e.date, e.id) });
  };

  const remove = () => {
    if (!entry) return;
    haptic("warn");
    const e = s.removeEntry(entry.date, entry.id);
    ui.close(id);
    if (e) ui.toast(`Removed ${e.name}`, { label: "Undo", run: () => s.restoreEntries([e]) });
  };

  return (
    <Sheet id={id} depth={depth} detent="large">
      <div className="scroll-y flex-1 px-5 pb-32">
        <div className="relative">
          <motion.div layoutId={`food-hero-${candidate.key}`} className="relative aspect-[1/0.86] overflow-hidden rounded-[30px] shadow-[0_24px_50px_-24px_rgb(80_40_30/0.45)]">
            <FoodImage name={name} category={candidate.category} className="absolute inset-0" />
            <AnimatePresence>
              {showPhoto && photoUrl && (
                <motion.img key="photo" src={photoUrl} alt="Your photo" className="absolute inset-0 h-full w-full object-cover" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} />
              )}
            </AnimatePresence>
          </motion.div>
          {libFood && (
            <Pressable aria-label="Favorite" onClick={() => s.toggleFavorite(libFood.id)} className="glass absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full">
              <motion.span animate={{ scale: libFood.favorite ? [1, 1.35, 1] : 1 }} transition={{ duration: 0.35 }}>
                <Heart size={19} fill={libFood.favorite ? "var(--rose)" : "none"} stroke={libFood.favorite ? "var(--rose)" : "currentColor"} />
              </motion.span>
            </Pressable>
          )}
          {photoUrl && (
            <Pressable onClick={() => setShowPhoto((v) => !v)} className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-white/80 p-1 pr-3 text-[12px] font-medium backdrop-blur">
              <img src={photoUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
              {showPhoto ? "Studio shot" : "Your photo"}
            </Pressable>
          )}
        </div>

        <div className="mt-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {editing ? (
              <input value={name} onChange={(e) => setName(e.target.value)} className="field font-display w-full px-3 py-1 text-[30px]" />
            ) : (
              <h2 className="font-display text-[34px] leading-[1.05]">{name}</h2>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-3">
              {candidate.brand && <span>{candidate.brand}</span>}
              <span className="rounded-full bg-[rgb(43_35_32/0.05)] px-2 py-0.5">{SOURCE[candidate.source] ?? "Food"}</span>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-[40px] leading-none"><AnimatedNumber value={total.calories} /></div>
            <div className="mt-1 text-[12px] text-ink-3">kcal</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {MACROS.map((m) => (
            <div key={m.key} className="rounded-2xl px-3 py-2.5" style={{ background: m.soft }}>
              <div className="text-[11px] font-medium" style={{ color: m.color, filter: "brightness(0.75)" }}>{m.label}</div>
              <div className="num mt-0.5 text-[17px] font-medium">{round(total[m.key], 1)}<span className="text-[11px] text-ink-3">g</span></div>
            </div>
          ))}
        </div>

        <div className="card mt-4 px-4 pb-3 pt-4">
          <div className="flex items-end justify-between">
            <div>
              <div className="eyebrow">Portion</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display num text-[34px] leading-none" data-testid="qty">{round(qty, 2)}</span>
                <span className="text-[13px] text-ink-2">{qty === 1 ? "serving" : "servings"} · {candidate.serving.label}{grams ? ` · ${grams} g` : ""}</span>
              </div>
            </div>
            <div className="flex gap-1.5">
              <Pressable aria-label="Less" onClick={() => setQty((q) => Math.max(0.25, round(q - 0.25, 2)))} className="grid h-9 w-9 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Minus size={17} /></Pressable>
              <Pressable aria-label="More" onClick={() => setQty((q) => Math.min(8, round(q + 0.25, 2)))} className="grid h-9 w-9 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Plus size={17} /></Pressable>
            </div>
          </div>
          <div className="-mx-4 mt-2"><Scrubber value={qty} onChange={setQty} /></div>
        </div>

        <div className="mt-4">
          <Segmented id={`meal-${id}`} size="sm" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: m.short }))} />
        </div>

        <div className="card mt-4 px-4 py-2">
          <button className="flex w-full items-center justify-between py-2 text-left" onClick={() => setShowFacts((v) => !v)}>
            <span className="text-[14.5px] font-medium">Full nutrition</span>
            <span className="flex items-center gap-3">
              {showFacts && (
                <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setEditing((v) => !v); }} className="rounded-full bg-[rgb(43_35_32/0.05)] px-3 py-1 text-[12px] font-medium text-ink-2">
                  {editing ? "Done" : "Edit"}
                </span>
              )}
              <motion.span animate={{ rotate: showFacts ? 180 : 0 }}><ChevronDown size={18} /></motion.span>
            </span>
          </button>
          <AnimatePresence initial={false}>
            {showFacts && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 32 }} className="overflow-hidden">
                <NutritionEditor nutrients={nutrients} onChange={setNutrients} scale={qty} editable={editing} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex gap-2.5 px-5 pt-6" style={{ paddingBottom: "calc(var(--safe-bottom) + 18px)", background: "linear-gradient(180deg, transparent, rgb(250 244 239) 40%)" }}>
        {entry && (
          <Pressable aria-label="Delete" onClick={remove} className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full bg-[rgb(231_118_106/0.12)] text-coral"><Trash size={20} /></Pressable>
        )}
        <Pressable ref={cta} onClick={save} feedback={null} className="btn-ink h-[54px] flex-1 rounded-full text-[15.5px] font-medium" data-testid="food-cta">
          {entry ? "Save changes" : `Add to ${mealLabel} · ${fmtKcal(total.calories)} kcal`}
        </Pressable>
      </div>
    </Sheet>
  );
}
