"use client";
import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { entryTotal, fmtKcal, round } from "@/lib/nutrients";
import { haptic } from "@/lib/haptics";
import type { Entry } from "@/lib/types";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { FoodImage } from "../food/FoodImage";
import { Trash } from "../ui/Icons";

/** A logged item. Tap to edit; swipe left to remove (with undo). */
export function EntryRow({ entry }: { entry: Entry }) {
  const x = useMotionValue(0);
  const reveal = useTransform(x, [-110, -30, 0], [1, 0.4, 0]);
  const trashScale = useTransform(x, [-120, -60, 0], [1.15, 0.9, 0.6]);
  const remove = useOlive((s) => s.removeEntry);
  const restore = useOlive((s) => s.restoreEntries);
  const open = useUI((s) => s.open);
  const toast = useUI((s) => s.toast);
  const total = entryTotal(entry);

  const del = () => {
    haptic("warn");
    const e = remove(entry.date, entry.id);
    if (e) toast(`Removed ${e.name}`, { label: "Undo", run: () => restore([e]) });
  };
  const onDragEnd = (_: unknown, i: PanInfo) => {
    if (i.offset.x < -100 || i.velocity.x < -700) { animate(x, -400, { duration: 0.2 }); setTimeout(del, 120); }
    else animate(x, 0, { type: "spring", stiffness: 500, damping: 34 });
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, height: 0, scale: 0.9, transition: { duration: 0.22 } }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="relative list-none"
    >
      <motion.div className="absolute inset-y-1 right-1 flex w-24 items-center justify-end rounded-2xl pr-5 text-white" style={{ opacity: reveal, background: "linear-gradient(90deg, transparent, #e7766a)" }}>
        <motion.span style={{ scale: trashScale }}><Trash size={20} /></motion.span>
      </motion.div>
      <motion.button
        type="button"
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.7, right: 0.05 }}
        style={{ x }}
        onDragEnd={onDragEnd}
        whileTap={{ scale: 0.985 }}
        onClick={() => {
          if (Math.abs(x.get()) > 4) return;
          haptic("tick");
          open({ type: "food", candidate: { key: entry.foodId, name: entry.name, brand: entry.brand, serving: entry.serving, nutrients: entry.nutrients, source: "manual", category: entry.category, foodId: entry.foodId }, meal: entry.meal, date: entry.date, entry, photoId: entry.photoId });
        }}
        className="relative flex w-full items-center gap-3 rounded-2xl px-1 py-1.5 text-left"
        data-testid="entry-row"
      >
        <FoodImage name={entry.name} category={entry.category} className="h-[46px] w-[46px] shrink-0 rounded-[15px] shadow-[0_4px_12px_-6px_rgb(80_40_30/0.35)]" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-medium leading-tight">{entry.name}</div>
          <div className="mt-0.5 truncate text-[12.5px] text-ink-3">
            {entry.quantity !== 1 ? `${round(entry.quantity, 2)} × ` : ""}{entry.serving.label}
            {entry.brand ? ` · ${entry.brand}` : ""}
          </div>
        </div>
        <div className="num shrink-0 text-[14.5px] text-ink-2">{fmtKcal(total.calories)}</div>
      </motion.button>
    </motion.li>
  );
}
