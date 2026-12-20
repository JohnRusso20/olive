"use client";
import { motion } from "motion/react";
import { MACROS, fmtGrams } from "@/lib/nutrients";
import type { Goals, Nutrients } from "@/lib/types";
import { useUI } from "@/store/useUI";
import { Check } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";

/** Four slim liquid capsules. Tap for the full nutrition breakdown. */
export function MacroRow({ totals, goals }: { totals: Nutrients; goals: Goals }) {
  const open = useUI((s) => s.open);
  return (
    <Pressable squish={0.98} onClick={() => open({ type: "nutrition" })} className="card grid w-full grid-cols-4 gap-3 px-4 py-4 text-left" data-testid="macro-row">
      {MACROS.map((m) => {
        const v = totals[m.key];
        const g = goals[m.key];
        const pct = g > 0 ? v / g : 0;
        const done = pct >= 1;
        return (
          <div key={m.key} className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-medium text-ink-3">
              {m.label}
              {done && (
                <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 14 }} className="grid h-3.5 w-3.5 place-items-center rounded-full text-white" style={{ background: m.color }}>
                  <Check size={9} strokeWidth={3} />
                </motion.span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-0.5">
              <span className="num text-[19px] font-medium tracking-tight">{fmtGrams(v)}</span>
              <span className="num text-[11px] text-ink-3">/{g}g</span>
            </div>
            <div className="relative mt-2 h-[7px] overflow-hidden rounded-full" style={{ background: m.soft }}>
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ background: `linear-gradient(90deg, ${m.soft}, ${m.color})`, boxShadow: `0 0 8px ${m.color}` }}
                initial={false}
                animate={{ width: `${Math.min(100, pct * 100)}%` }}
                transition={{ type: "spring", stiffness: 140, damping: 18 }}
              />
              <div className="absolute inset-x-1 top-[1px] h-[2px] rounded-full bg-white/50" />
            </div>
          </div>
        );
      })}
    </Pressable>
  );
}
