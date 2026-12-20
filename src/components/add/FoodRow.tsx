"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { fmtKcal, round } from "@/lib/nutrients";
import type { FoodCandidate } from "@/lib/types";
import { FoodImage } from "../food/FoodImage";
import { Check, Plus } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";

/** Search/recent result. Tap → detail; the + quick-adds one serving with a little celebration. */
export function FoodRow({ c, onOpen, onQuickAdd, index = 0 }: { c: FoodCandidate; onOpen(): void; onQuickAdd(rect: DOMRect): void; index?: number }) {
  const [added, setAdded] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 32, delay: Math.min(index, 8) * 0.025 }}
      className="list-none"
    >
      <div className="flex items-center gap-3 rounded-2xl py-1.5">
        <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={onOpen} data-testid="food-row">
          <FoodImage name={c.name} category={c.category} className="h-12 w-12 shrink-0 rounded-[16px]" noGenerate={c.source !== "local" && !c.foodId} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium">{c.name}</div>
            <div className="num truncate text-[12.5px] text-ink-3">
              {c.brand ? `${c.brand} · ` : ""}{c.serving.label} · {fmtKcal(c.nutrients.calories)} kcal · P {round(c.nutrients.protein)}
            </div>
          </div>
        </button>
        <Pressable
          ref={btn}
          aria-label={`Quick add ${c.name}`}
          feedback="success"
          onClick={() => {
            if (btn.current) onQuickAdd(btn.current.getBoundingClientRect());
            setAdded(true);
            setTimeout(() => setAdded(false), 1400);
          }}
          className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full"
          style={{ background: added ? "var(--c-fiber)" : "rgb(43 35 32 / 0.05)", color: added ? "#fff" : "var(--ink-2)", transition: "background .25s" }}
          data-testid="quick-add"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={added ? "y" : "n"} initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 60 }} transition={{ type: "spring", stiffness: 600, damping: 20 }}>
              {added ? <Check size={17} strokeWidth={2.2} /> : <Plus size={17} />}
            </motion.span>
          </AnimatePresence>
        </Pressable>
      </div>
    </motion.li>
  );
}
