"use client";
import { AnimatePresence, motion, useMotionValue, type PanInfo } from "motion/react";
import { shiftKey } from "@/lib/dates";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { fmtKcal } from "@/lib/nutrients";
import { MEALS } from "@/lib/types";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { LiquidOrb } from "../orb/LiquidOrb";
import { DayHeader } from "./DayHeader";
import { MacroRow } from "./MacroRow";
import { MealCard } from "./MealCard";
import { useDayData } from "./useDayData";

/**
 * One scrollable day. The orb persists across days (its liquid level springs to the
 * new day's value and sloshes with the swipe); macros + meals slide in per day.
 */
export function DayView() {
  const date = useUI((s) => s.date);
  const dir = useUI((s) => s.direction);
  const setDate = useUI((s) => s.setDate);
  const goals = useOlive((s) => s.goals);
  const { totals, meals, mealTotals } = useDayData(date);
  const x = useMotionValue(0);

  const onDragEnd = (_: unknown, i: PanInfo) => {
    fx.emit("slosh", { velocity: i.velocity.x });
    if (i.offset.x < -70 || i.velocity.x < -520) { haptic("soft"); setDate(shiftKey(date, 1)); }
    else if (i.offset.x > 70 || i.velocity.x > 520) { haptic("soft"); setDate(shiftKey(date, -1)); }
  };

  return (
    <div className="scroll-y absolute inset-0" data-testid="day-scroll">
      <DayHeader />
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.32}
        dragSnapToOrigin
        style={{ x }}
        onDrag={(_, i) => { if (Math.abs(i.velocity.x) > 300) fx.emit("slosh", { velocity: i.velocity.x * 0.05 }); }}
        onDragEnd={onDragEnd}
        className="touch-pan-y px-4 pb-36"
        data-testid="day-pager"
      >
        <section className="pt-5 pb-4">
          <LiquidOrb eaten={totals.calories} goal={goals.calories} />
          <div className="num mt-4 text-center text-[13px] text-ink-3">
            <span className="text-ink-2">{fmtKcal(totals.calories)}</span> eaten · goal {fmtKcal(goals.calories)}
          </div>
        </section>

        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={date}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d >= 0 ? 70 : -70, opacity: 0, scale: 0.98, filter: "blur(8px)" }),
              center: { x: 0, opacity: 1, scale: 1, filter: "blur(0px)" },
              exit: (d: number) => ({ x: d >= 0 ? -70 : 70, opacity: 0, scale: 0.98, filter: "blur(8px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 340, damping: 34 }}
            className="flex flex-col gap-3"
          >
            <MacroRow totals={totals} goals={goals} />
            {MEALS.map((m, i) => (
              <MealCard key={m.key} meal={m.key} date={date} entries={meals[m.key]} totals={mealTotals[m.key]} index={i} />
            ))}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
