"use client";
import { fmtKcal, goalsFromPreset, macroCalories, MACROS, PRESETS, type MacroPreset, calText } from "@/lib/nutrients";
import type { Goals } from "@/lib/types";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { Minus, Plus } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Stepper } from "../ui/Stepper";

export function CalorieDial({ value, onChange }: { value: number; onChange(v: number): void }) {
  return (
    <div className="flex items-center justify-between">
      <Pressable aria-label="Fewer calories" onClick={() => onChange(Math.max(1000, value - 50))} className="glass grid h-12 w-12 place-items-center rounded-full"><Minus size={20} /></Pressable>
      <div className="text-center">
        <div className="font-display text-[64px] leading-none" data-testid="calorie-goal"><AnimatedNumber value={value} /></div>
        <div className="mt-1 text-[12.5px] text-ink-3">calories per day</div>
      </div>
      <Pressable aria-label="More calories" onClick={() => onChange(Math.min(5000, value + 50))} className="glass grid h-12 w-12 place-items-center rounded-full"><Plus size={20} /></Pressable>
    </div>
  );
}

export function PresetPicker({ calories, onPick, current }: { calories: number; onPick(g: Goals, p: MacroPreset): void; current?: MacroPreset }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {PRESETS.map((p) => {
        const g = goalsFromPreset(calories, p.key);
        const active = current === p.key;
        return (
          <Pressable key={p.key} squish={0.96} onClick={() => onPick(g, p.key)} className={`rounded-[20px] px-3 py-3 text-left transition-shadow ${active ? "bg-white shadow-[0_0_0_1.5px_var(--rose),0_10px_24px_-12px_rgb(226_140_140/0.7)]" : "card"}`} data-testid={`preset-${p.key}`}>
            <div className="text-[13.5px] font-medium">{p.label}</div>
            <div className="num mt-1 text-[11px] leading-snug text-ink-3">P {g.protein} · C {g.carbs} · F {g.fat}</div>
          </Pressable>
        );
      })}
    </div>
  );
}

export function MacroGoals({ goals, onChange }: { goals: Goals; onChange(g: Partial<Goals>): void }) {
  const implied = macroCalories(goals);
  const diff = implied - goals.calories;
  return (
    <div>
      <div className="divide-y divide-[var(--line)]">
        {MACROS.map((m) => (
          <div key={m.key} className="flex items-center justify-between py-2.5">
            <span className="flex items-center gap-2 text-[14.5px]"><span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />{m.label}</span>
            <Stepper value={goals[m.key]} onChange={(v) => onChange({ [m.key]: v })} step={5} unit="g" testId={`goal-${m.key}`} />
          </div>
        ))}
      </div>
      <p className="num mt-2 text-[12px] text-ink-3">
        Protein, carbs & fat add up to {calText(implied)}{Math.abs(diff) > 60 ? ` — ${fmtKcal(Math.abs(diff))} ${diff > 0 ? "above" : "below"} your goal` : " ✓"}
      </p>
    </div>
  );
}
