"use client";
import { AnimatePresence, motion } from "motion/react";
import { format } from "date-fns";
import { useRef } from "react";
import { dayTitle, fromKey, todayKey } from "@/lib/dates";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { entryTotal, fmtKcal, round, sumEntries, calText } from "@/lib/nutrients";
import type { Entry, MealKey, Nutrients } from "@/lib/types";
import { MEALS } from "@/lib/types";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { FoodImage } from "../food/FoodImage";
import { Cookie, Moon, Plus, Sun, Sunrise } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { EntryRow } from "./EntryRow";
import { usePreviousMeal } from "./useDayData";

const GLYPH: Record<MealKey, { Icon: typeof Sun; bg: string; fg: string }> = {
  breakfast: { Icon: Sunrise, bg: "#fbe3cf", fg: "#c9744a" },
  lunch: { Icon: Sun, bg: "#f8edc6", fg: "#b38a1e" },
  dinner: { Icon: Moon, bg: "#e7e1f5", fg: "#7365b5" },
  snack: { Icon: Cookie, bg: "#f7dcdc", fg: "#c0646b" },
};

export function MealCard({ meal, date, entries, totals, index }: { meal: MealKey; date: string; entries: Entry[]; totals: Nutrients; index: number }) {
  const open = useUI((s) => s.open);
  const toast = useUI((s) => s.toast);
  const copyMeal = useOlive((s) => s.copyMeal);
  const removeEntry = useOlive((s) => s.removeEntry);
  const saveMeal = useOlive((s) => s.saveMeal);
  const reminders = useOlive((s) => s.reminders);
  const prev = usePreviousMeal(date, meal);
  const chipRef = useRef<HTMLButtonElement>(null);
  const info = MEALS.find((m) => m.key === meal)!;
  const { Icon, bg, fg } = GLYPH[meal];

  const nowHM = format(new Date(), "HH:mm");
  const nudge = date === todayKey() && !entries.length && reminders.active[meal] && nowHM > reminders.times[meal] && meal !== "snack";

  const useUsual = () => {
    if (!prev) return;
    haptic("success");
    const added = copyMeal(prev.date, meal, date, meal);
    if (chipRef.current) fx.emit("fly", { from: chipRef.current.getBoundingClientRect(), foodName: added[0]?.name ?? "", category: added[0]?.category });
    const kcal = sumEntries(added).calories;
    toast(`${info.label} added · ${calText(kcal)}`, { label: "Undo", run: () => added.forEach((e) => removeEntry(date, e.id)) });
  };

  const prevLabel = prev ? (dayTitle(prev.date) === format(fromKey(prev.date), "EEEE") ? format(fromKey(prev.date), "EEE") : dayTitle(prev.date).toLowerCase()) : "";
  const prevKcal = prev ? Math.round(prev.entries.reduce((a, e) => a + entryTotal(e).calories, 0)) : 0;

  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30, delay: 0.04 * index }}
      className="card px-4 pb-2 pt-3.5"
      data-testid={`meal-${meal}`}
    >
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: bg, color: fg }}><Icon size={18} /></div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[22px] leading-none">{info.label}</div>
          <div className="num mt-1 text-[11.5px] text-ink-3">
            {entries.length ? `P ${round(totals.protein)} · C ${round(totals.carbs)} · F ${round(totals.fat)} · Fiber ${round(totals.fiber)}` : nudge ? "Haven't logged this yet" : "Nothing yet"}
          </div>
        </div>
        {entries.length > 0 && <div className="num text-[15px] font-medium">{fmtKcal(totals.calories)}<span className="ml-1 text-[11px] font-normal text-ink-3">calories</span></div>}
        <Pressable aria-label={`Add to ${info.label}`} onClick={() => open({ type: "add", meal })} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)] text-ink-2" data-testid={`add-${meal}`}>
          <Plus size={17} />
        </Pressable>
      </div>

      <ul className="mt-2">
        <AnimatePresence initial={false}>
          {entries.map((e) => <EntryRow key={e.id} entry={e} />)}
        </AnimatePresence>
      </ul>

      {!entries.length && (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2.5 pt-1">
          {prev && (
            <Pressable ref={chipRef} onClick={useUsual} className="flex shrink-0 items-center gap-2 rounded-full bg-white/70 py-1.5 pl-1.5 pr-3 text-[12.5px] shadow-[inset_0_0_0_0.5px_rgb(43_35_32/0.08)]" data-testid={`usual-${meal}`}>
              <span className="flex -space-x-2">
                {prev.entries.slice(0, 3).map((e) => (
                  <span key={e.id} className="h-6 w-6 overflow-hidden rounded-full ring-2 ring-white"><MiniImg e={e} /></span>
                ))}
              </span>
              <span>Same as {prevLabel}</span>
              <span className="num text-ink-3">{fmtKcal(prevKcal)}</span>
            </Pressable>
          )}
          <Pressable onClick={() => open({ type: "camera", mode: "photo", meal })} className="shrink-0 rounded-full bg-white/50 px-3 py-1.5 text-[12.5px] text-ink-2 shadow-[inset_0_0_0_0.5px_rgb(43_35_32/0.06)]">Snap it</Pressable>
          <Pressable onClick={() => open({ type: "add", meal, tab: "recent" })} className="shrink-0 rounded-full bg-white/50 px-3 py-1.5 text-[12.5px] text-ink-2 shadow-[inset_0_0_0_0.5px_rgb(43_35_32/0.06)]">Recents</Pressable>
        </div>
      )}

      {entries.length >= 2 && (
        <div className="flex justify-end pb-1.5">
          <button
            className="text-[11.5px] font-medium text-ink-3 transition-colors hover:text-ink-2"
            onClick={() => {
              const name = `${info.label} · ${entries.slice(0, 2).map((e) => e.name).join(" & ")}`;
              saveMeal(name, entries.map((e) => ({ foodId: e.foodId, name: e.name, brand: e.brand, serving: e.serving, nutrients: e.nutrients, quantity: e.quantity, category: e.category })), meal);
              haptic("success");
              toast("Saved to your meals");
            }}
          >
            Save as meal
          </button>
        </div>
      )}
    </motion.section>
  );
}

const MiniImg = ({ e }: { e: Entry }) => <FoodImage name={e.name} category={e.category} className="h-full w-full" noGenerate />;
