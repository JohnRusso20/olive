"use client";
import { motion } from "motion/react";
import { dayTitle, shortDate } from "@/lib/dates";
import { fmtKcal, MACROS, round, calText } from "@/lib/nutrients";
import { MEALS } from "@/lib/types";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { useDayData } from "../day/useDayData";
import { Sheet, SheetTitle } from "../ui/Sheet";

/** The deeper view: every nutrient for the day and how each meal contributed. */
export function NutritionSheet({ id, depth }: { id: string; depth: number }) {
  const date = useUI((s) => s.date);
  const goals = useOlive((s) => s.goals);
  const { totals, mealTotals } = useDayData(date);
  const kcalFrom = { protein: totals.protein * 4, carbs: totals.carbs * 4, fat: totals.fat * 9 };
  const kcalSum = kcalFrom.protein + kcalFrom.carbs + kcalFrom.fat || 1;

  return (
    <Sheet id={id} depth={depth} header={<SheetTitle title="Nutrition" subtitle={`${dayTitle(date)} · ${shortDate(date)}`} />}>
      <div className="scroll-y flex-1 px-5 pb-12">
        <div className="card px-4 py-4">
          <div className="flex items-baseline justify-between">
            <div><span className="font-display text-[44px] leading-none">{fmtKcal(totals.calories)}</span><span className="ml-1.5 text-[13px] text-ink-3">of {calText(goals.calories)}</span></div>
            <div className="num text-[13px] text-ink-2">{Math.round((totals.calories / goals.calories) * 100)}%</div>
          </div>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[rgb(43_35_32/0.05)]">
            {(["protein", "carbs", "fat"] as const).map((k) => (
              <motion.div key={k} initial={{ width: 0 }} animate={{ width: `${(kcalFrom[k] / kcalSum) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} style={{ background: MACROS.find((m) => m.key === k)!.color }} />
            ))}
          </div>
          <div className="num mt-2 flex justify-between text-[11.5px] text-ink-3">
            {(["protein", "carbs", "fat"] as const).map((k) => <span key={k}>{MACROS.find((m) => m.key === k)!.label} {Math.round((kcalFrom[k] / kcalSum) * 100)}%</span>)}
          </div>
        </div>

        <div className="card mt-3 px-4 py-2">
          {MACROS.map((m) => {
            const v = totals[m.key], g = goals[m.key];
            return (
              <div key={m.key} className="py-3">
                <div className="flex items-baseline justify-between text-[14.5px]">
                  <span className="font-medium">{m.label}</span>
                  <span className="num text-ink-2">{round(v)} <span className="text-ink-3">/ {g} g</span> <span className="ml-2 text-[12px] text-ink-3">{g - v > 0 ? `${round(g - v)} g to go` : "goal met"}</span></span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ background: m.soft }}>
                  <motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (v / g) * 100)}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} style={{ background: m.color }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="eyebrow mb-2 mt-6">Also tracked</div>
        <div className="card grid grid-cols-2 gap-px overflow-hidden">
          {[
            { label: "Sugar", v: totals.sugar ?? 0, u: "g" },
            { label: "Saturated fat", v: totals.satFat ?? 0, u: "g" },
            { label: "Sodium", v: totals.sodium ?? 0, u: "mg" },
            { label: "Cholesterol", v: totals.cholesterol ?? 0, u: "mg" },
          ].map((x) => (
            <div key={x.label} className="bg-white/40 px-4 py-3">
              <div className="text-[12px] text-ink-3">{x.label}</div>
              <div className="num mt-0.5 text-[18px] font-medium">{round(x.v)}<span className="ml-0.5 text-[11px] font-normal text-ink-3">{x.u}</span></div>
            </div>
          ))}
        </div>

        <div className="eyebrow mb-2 mt-6">By meal</div>
        <div className="card px-4 py-1">
          {MEALS.map((m) => {
            const t = mealTotals[m.key];
            const share = totals.calories ? t.calories / totals.calories : 0;
            return (
              <div key={m.key} className="flex items-center gap-3 py-3">
                <div className="w-[92px] shrink-0 text-[14px]">{m.short}</div>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[rgb(43_35_32/0.05)]">
                  <motion.div className="h-full rounded-full" style={{ background: "linear-gradient(90deg,#f2b89c,#e2848b)" }} initial={{ width: 0 }} animate={{ width: `${share * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                </div>
                <div className="num w-[96px] shrink-0 text-right text-[12.5px] leading-tight text-ink-2">{calText(t.calories)}<div className="text-[11px] text-ink-3">{round(t.protein)} g protein</div></div>
              </div>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
