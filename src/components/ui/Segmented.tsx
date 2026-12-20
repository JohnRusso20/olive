"use client";
import { motion } from "motion/react";
import clsx from "clsx";
import { haptic } from "@/lib/haptics";

interface Opt<T extends string> { value: T; label: React.ReactNode }

/** Segmented control with a liquid pill that springs between options. */
export function Segmented<T extends string>({
  options, value, onChange, id, size = "md", tone = "light", className,
}: { options: Opt<NoInfer<T>>[]; value: T; onChange(v: NoInfer<T>): void; id: string; size?: "sm" | "md"; tone?: "light" | "dark"; className?: string }) {
  return (
    <div
      className={clsx(
        "relative flex rounded-full p-1",
        tone === "light" ? "bg-[rgb(43_35_32_/_0.05)] shadow-[inset_0_0_0_0.5px_rgb(43_35_32_/_0.05)]" : "bg-white/10",
        className,
      )}
      role="tablist"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => { if (!active) { haptic("tick"); onChange(o.value); } }}
            className={clsx(
              "relative z-10 flex-1 whitespace-nowrap rounded-full font-medium transition-colors duration-200",
              size === "sm" ? "px-3 py-1.5 text-[12.5px]" : "px-4 py-2 text-[13.5px]",
              tone === "light" ? (active ? "text-ink" : "text-ink-3") : active ? "text-[#1a1311]" : "text-white/60",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 -z-10 rounded-full"
                style={{
                  background: tone === "light" ? "linear-gradient(180deg,#fff,#fdf8f5)" : "linear-gradient(180deg,#fff,#f1ebe7)",
                  boxShadow: "0 1px 1px rgb(43 35 32 / 0.06), 0 4px 12px -4px rgb(43 35 32 / 0.18), inset 0 0 0 0.5px rgb(255 255 255 / 1)",
                }}
                transition={{ type: "spring", stiffness: 500, damping: 32, mass: 0.8 }}
              />
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
