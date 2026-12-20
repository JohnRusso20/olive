"use client";
import clsx from "clsx";
import { useState } from "react";
import type { Nutrients, NutrientKey } from "@/lib/types";
import { round } from "@/lib/nutrients";

const ROWS: { key: NutrientKey; label: string; unit: string; indent?: boolean; color?: string }[] = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g", color: "var(--c-protein)" },
  { key: "carbs", label: "Carbohydrates", unit: "g", color: "var(--c-carbs)" },
  { key: "fiber", label: "Fiber", unit: "g", indent: true, color: "var(--c-fiber)" },
  { key: "sugar", label: "Sugar", unit: "g", indent: true },
  { key: "fat", label: "Fat", unit: "g", color: "var(--c-fat)" },
  { key: "satFat", label: "Saturated fat", unit: "g", indent: true },
  { key: "sodium", label: "Sodium", unit: "mg" },
  { key: "cholesterol", label: "Cholesterol", unit: "mg" },
];

function Cell({ value, onChange, editable }: { value?: number; onChange(v: number | undefined): void; editable: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === undefined ? "" : String(round(value, 1));
  if (!editable) return <span className="num">{value === undefined ? "—" : round(value, 1)}</span>;
  return (
    <input
      inputMode="decimal"
      value={draft ?? shown}
      onFocus={() => setDraft(shown)}
      onBlur={() => setDraft(null)}
      placeholder="—"
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9.]/g, "");
        setDraft(t);
        onChange(t === "" ? undefined : parseFloat(t));
      }}
      className="num field w-[76px] px-2.5 py-1.5 text-right text-[15px]"
    />
  );
}

/** Nutrition facts table. `scale` multiplies displayed values (servings); edits are per serving. */
export function NutritionEditor({ nutrients, onChange, scale = 1, editable }: { nutrients: Nutrients; onChange(n: Nutrients): void; scale?: number; editable: boolean }) {
  return (
    <div className="divide-y divide-[var(--line)]">
      {ROWS.map((r) => {
        const v = nutrients[r.key];
        return (
          <div key={r.key} className={clsx("flex items-center justify-between py-2.5 text-[14.5px]", r.indent && "pl-4 text-ink-2")}>
            <span className="flex items-center gap-2">
              {r.color && <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />}
              {r.label}
              {editable && <span className="text-[11px] text-ink-3">per serving</span>}
            </span>
            <span className="flex items-center gap-1.5 text-ink-2">
              <Cell
                editable={editable}
                value={v === undefined ? undefined : editable ? v : v * scale}
                onChange={(nv) => onChange({ ...nutrients, [r.key]: r.key === "calories" || ["protein", "carbs", "fat", "fiber"].includes(r.key) ? nv ?? 0 : nv })}
              />
              <span className="w-7 text-[12px] text-ink-3">{r.unit}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
