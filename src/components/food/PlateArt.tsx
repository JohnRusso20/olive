"use client";
import { memo } from "react";
import type { FoodCategory } from "@/lib/types";
import { PALETTE } from "./palette";

/**
 * Quiet placeholder shown before (or instead of) a generated photo: a soft
 * category-tinted wash with the food's initial set in the display serif.
 * Deterministic per food, and it scales to any tile size via the viewBox.
 */
export const PlateArt = memo(function PlateArt({ name, category = "dish", className }: { name: string; category?: FoodCategory; className?: string }) {
  const [a, b] = PALETTE[category] ?? PALETTE.dish;
  const letter = (name.trim().match(/[A-Za-z0-9]/)?.[0] ?? "·").toUpperCase();
  return (
    <div className={className} aria-hidden style={{ background: `radial-gradient(120% 90% at 30% 20%, ${b}55 0%, transparent 60%), radial-gradient(110% 100% at 80% 90%, ${a}4d 0%, transparent 65%), #f4ebe5` }}>
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <text x="50" y="50" dy="0.34em" textAnchor="middle" fontSize="46" fontStyle="italic" fill="rgb(43 35 32 / 0.32)" style={{ fontFamily: "var(--font-display)" }}>
          {letter}
        </text>
      </svg>
    </div>
  );
});
