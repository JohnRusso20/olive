"use client";
import { motion } from "motion/react";
import { mealForTime } from "@/lib/dates";
import { useUI } from "@/store/useUI";
import { Camera, Plus, Sparkle } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";

/** Floating liquid-glass dock: camera · talk to Olive · add. */
export function AgentDock() {
  const open = useUI((s) => s.open);
  return (
    <motion.div
      className="absolute inset-x-0 z-30 flex items-center gap-2.5 px-4"
      style={{ bottom: "calc(var(--safe-bottom) + 18px)" }}
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 26, delay: 0.25 }}
    >
      <Pressable aria-label="Take a photo" onClick={() => open({ type: "camera", mode: "photo", meal: mealForTime() })} className="glass glass-strong grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full" data-testid="dock-camera">
        <Camera size={22} />
      </Pressable>
      <Pressable squish={0.97} onClick={() => open({ type: "agent" })} className="glass glass-strong flex h-[54px] min-w-0 flex-1 items-center gap-2.5 rounded-full pl-4 pr-5 text-left" data-testid="dock-agent">
        <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full text-white" style={{ background: "radial-gradient(circle at 35% 30%, #f9d7c4, #e2848b 70%)" }}>
          <Sparkle size={15} />
          <span className="absolute inset-0 rounded-full breathe" style={{ boxShadow: "0 0 14px 2px rgb(226 132 139 / 0.55)" }} />
        </span>
        <span className="truncate text-[15px] text-ink-3">Tell Olive what you ate…</span>
      </Pressable>
      <Pressable aria-label="Add food" onClick={() => open({ type: "add", meal: mealForTime() })} className="btn-ink grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full" data-testid="dock-add">
        <Plus size={24} />
      </Pressable>
    </motion.div>
  );
}
