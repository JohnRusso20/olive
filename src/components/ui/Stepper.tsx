"use client";
import { useState } from "react";
import { Minus, Plus } from "./Icons";
import { Pressable } from "./Pressable";

/** Compact −/value/+ with direct typing. */
export function Stepper({ value, onChange, step = 5, min = 0, max = 9999, unit, testId }: { value: number; onChange(v: number): void; step?: number; min?: number; max?: number; unit?: string; testId?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="flex items-center gap-1">
      <Pressable aria-label="Decrease" onClick={() => onChange(clamp(value - step))} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Minus size={15} /></Pressable>
      <span className="field flex items-baseline px-2 py-1">
        <input
          value={draft ?? String(value)}
          onFocus={() => setDraft(String(value))}
          inputMode="numeric"
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
          onBlur={() => { onChange(clamp(parseInt(draft || "0"))); setDraft(null); }}
          className="num w-12 bg-transparent text-right text-[15px] font-medium outline-none"
          data-testid={testId}
        />
        {unit && <span className="ml-0.5 text-[11px] text-ink-3">{unit}</span>}
      </span>
      <Pressable aria-label="Increase" onClick={() => onChange(clamp(value + step))} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Plus size={15} /></Pressable>
    </div>
  );
}
