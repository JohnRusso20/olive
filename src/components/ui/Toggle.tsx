"use client";
import { motion } from "motion/react";
import { haptic } from "@/lib/haptics";

/** iOS-style switch with a squishy knob. */
export function Toggle({ on, onChange, label }: { on: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => { haptic("tick"); onChange(!on); }}
      className="relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-300"
      style={{ background: on ? "linear-gradient(180deg,#9cc495,#7fae78)" : "rgb(43 35 32 / 0.12)", boxShadow: "inset 0 1px 2px rgb(43 35 32 / 0.12)" }}
    >
      <motion.span
        className="absolute top-[3px] h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgb(43_35_32/0.25)]"
        animate={{ left: on ? 23 : 3 }}
        whileTap={{ width: 30 }}
        transition={{ type: "spring", stiffness: 600, damping: 32 }}
      />
    </button>
  );
}
