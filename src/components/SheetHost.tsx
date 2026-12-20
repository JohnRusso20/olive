"use client";
import { AnimatePresence } from "motion/react";
import { useEffect } from "react";
import { useUI } from "@/store/useUI";
import { AddSheet } from "./add/AddSheet";
import { FoodSheet } from "./add/FoodSheet";
import { ManualSheet } from "./add/ManualSheet";
import { AgentSheet } from "./agent/AgentSheet";
import { CalendarSheet } from "./calendar/CalendarSheet";
import { CameraSheet } from "./camera/CameraSheet";
import { NutritionSheet } from "./settings/NutritionSheet";
import { SettingsSheet } from "./settings/SettingsSheet";

/** Renders the sheet stack. Each sheet knows its depth so lower ones recede. */
export function SheetHost() {
  const sheets = useUI((s) => s.sheets);

  // Escape dismisses the top sheet (desktop nicety)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const { sheets: stack, close } = useUI.getState();
      const top = stack[stack.length - 1];
      if (top) { e.preventDefault(); close(top.id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <AnimatePresence>
      {sheets.map((s, i) => {
        const depth = sheets.length - 1 - i;
        const common = { id: s.id, depth };
        switch (s.type) {
          case "add": return <AddSheet key={s.id} {...common} spec={s} />;
          case "food": return <FoodSheet key={s.id} {...common} spec={s} />;
          case "manual": return <ManualSheet key={s.id} {...common} spec={s} />;
          case "camera": return <CameraSheet key={s.id} {...common} spec={s} />;
          case "agent": return <AgentSheet key={s.id} {...common} spec={s} />;
          case "calendar": return <CalendarSheet key={s.id} {...common} />;
          case "settings": return <SettingsSheet key={s.id} {...common} />;
          case "nutrition": return <NutritionSheet key={s.id} {...common} />;
        }
      })}
    </AnimatePresence>
  );
}
