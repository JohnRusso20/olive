"use client";
import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef } from "react";
import clsx from "clsx";
import { haptic } from "@/lib/haptics";

type Props = HTMLMotionProps<"button"> & { squish?: number; feedback?: "tick" | "soft" | "success" | null };

/** Button with a springy squash on press, haptic tick and pointer-following glass sheen. */
export const Pressable = forwardRef<HTMLButtonElement, Props>(function Pressable(
  { className, squish = 0.94, feedback = "tick", onClick, onPointerMove, type = "button", ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={{ scale: squish }}
      transition={{ type: "spring", stiffness: 650, damping: 22, mass: 0.6 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
        onPointerMove?.(e);
      }}
      onClick={(e) => {
        if (feedback) haptic(feedback);
        onClick?.(e);
      }}
      className={clsx("select-none outline-none focus-visible:ring-2 focus-visible:ring-rose/40", className)}
      {...rest}
    />
  );
});

export const spring = { type: "spring" as const, stiffness: 420, damping: 34, mass: 0.9 };
export const bouncy = { type: "spring" as const, stiffness: 520, damping: 22, mass: 0.8 };
export const soft = { type: "spring" as const, stiffness: 260, damping: 30 };
