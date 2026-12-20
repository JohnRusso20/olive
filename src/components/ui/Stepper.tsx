"use client";
import { useEffect, useState } from "react";
import { Minus, Plus } from "./Icons";
import { Pressable } from "./Pressable";

/** Compact −/value/+ with direct typing. */
export function Stepper({ value, onChange, step = 5, min = 0, max = 9999, unit, testId }: { value: number; onChange(v: number): void; step?: number; min?: number; max?: number; unit?: string; testId?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="flex items-center gap-1">
      <Pressable aria-label="Decrease" onClick={() => onChange(clamp(value - step))} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Minus size={15} /></Pressable>
      <span className="field flex items-baseline px-2 py-1">
        <input
          value={text}
          inputMode="numeric"
          onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
          onBlur={() => { const v = clamp(parseInt(text || "0")); onChange(v); setText(String(v)); }}
          className="num w-12 bg-transparent text-right text-[15px] font-medium outline-none"
          data-testid={testId}
        />
        {unit && <span className="ml-0.5 text-[11px] text-ink-3">{unit}</span>}
      </span>
      <Pressable aria-label="Increase" onClick={() => onChange(clamp(value + step))} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Plus size={15} /></Pressable>
    </div>
  );
}
