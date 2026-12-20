"use client";
import { motion } from "motion/react";
import type { ActionReceipt } from "@/lib/types";
import { Check, Copy, Edit, Trash, Undo } from "../ui/Icons";

const ICON = { added: Check, copied: Copy, updated: Edit, removed: Trash, goals: Check };

export function Receipt({ r, onUndo, index }: { r: ActionReceipt; onUndo?: () => void; index: number }) {
  const Icon = ICON[r.kind];
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: r.undone ? 0.5 : 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 28, delay: index * 0.06 }}
      className="card mt-2 flex items-center gap-3 rounded-[18px] px-3 py-2.5"
      data-testid="receipt"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white" style={{ background: r.kind === "removed" ? "var(--coral)" : "var(--c-fiber)" }}>
        <Icon size={15} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[13.5px] font-medium ${r.undone ? "line-through" : ""}`}>{r.label}</span>
        {r.detail && <span className="block truncate text-[12px] text-ink-3">{r.detail}</span>}
      </span>
      {onUndo && !r.undone && r.kind !== "goals" && (
        <button onClick={onUndo} className="flex shrink-0 items-center gap-1 rounded-full bg-[rgb(43_35_32/0.05)] px-2.5 py-1 text-[12px] font-medium text-ink-2">
          <Undo size={13} /> Undo
        </button>
      )}
      {r.undone && <span className="text-[12px] text-ink-3">Undone</span>}
    </motion.div>
  );
}
