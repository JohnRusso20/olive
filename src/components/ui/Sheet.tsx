"use client";
import { motion, useDragControls, type PanInfo } from "motion/react";
import clsx from "clsx";
import type { ReactNode } from "react";
import { useUI } from "@/store/useUI";

interface Props {
  id: string;
  depth: number; // 0 = top-most
  children: ReactNode;
  header?: ReactNode;
  detent?: "full" | "large" | "auto";
  tone?: "paper" | "dark";
  onClose?: () => void;
  className?: string;
}

/**
 * Bottom sheet with spring physics, drag-to-dismiss from the grabber/header, and an
 * iOS-style card stack: sheets underneath recede as new ones arrive.
 */
export function Sheet({ id, depth, children, header, detent = "large", tone = "paper", onClose, className }: Props) {
  const close = useUI((s) => s.close);
  const controls = useDragControls();
  const dismiss = () => (onClose ? onClose() : close(id));
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 650) dismiss();
  };
  const top = detent === "full" ? "calc(var(--safe-top) + 0px)" : detent === "large" ? "calc(var(--safe-top) + 44px)" : undefined;

  return (
    <div className="absolute inset-0 z-40" role="dialog" aria-modal="true" data-sheet={id}>
      <motion.div
        className="absolute inset-0"
        style={{ background: tone === "dark" ? "rgb(15 10 8 / 0.5)" : "rgb(43 35 32 / 0.16)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: depth === 0 ? 1 : 0.4 }}
        exit={{ opacity: 0 }}
        onClick={dismiss}
      />
      <motion.div
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.85 }}
        onDragEnd={onDragEnd}
        initial={{ y: "105%" }}
        animate={{ y: depth === 0 ? 0 : -10 * depth, scale: depth === 0 ? 1 : 1 - 0.05 * depth, filter: depth === 0 ? "brightness(1)" : "brightness(0.96)" }}
        exit={{ y: "105%", transition: { type: "spring", stiffness: 380, damping: 40 } }}
        transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.95 }}
        className={clsx(
          "absolute inset-x-0 bottom-0 flex flex-col overflow-hidden",
          detent === "full" ? "rounded-t-[0px]" : "rounded-t-[34px]",
          tone === "dark" ? "bg-[#17110f] text-white" : "",
          className,
        )}
        style={{
          top,
          maxHeight: detent === "auto" ? "92%" : undefined,
          transformOrigin: "50% 0%",
          ...(tone === "paper"
            ? {
                background: "linear-gradient(180deg, rgb(255 251 248 / 0.94), rgb(250 244 239 / 0.96))",
                backdropFilter: "blur(30px) saturate(160%)",
                WebkitBackdropFilter: "blur(30px) saturate(160%)",
                boxShadow: "inset 0 1px 0 rgb(255 255 255 / 1), 0 -20px 60px -20px rgb(70 40 30 / 0.25)",
              }
            : {}),
        }}
      >
        <div className="shrink-0 touch-none cursor-grab active:cursor-grabbing" onPointerDown={(e) => controls.start(e)}>
          <div className="flex justify-center pt-2.5 pb-1.5">
            <div className={clsx("h-[5px] w-10 rounded-full", tone === "dark" ? "bg-white/25" : "bg-black/12")} />
          </div>
          {header}
        </div>
        <div className="relative min-h-0 flex-1 flex flex-col">{children}</div>
      </motion.div>
    </div>
  );
}

export function SheetTitle({ title, subtitle, left, right }: { title: ReactNode; subtitle?: ReactNode; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-5 pb-3 pt-1">
      {left}
      <div className="min-w-0 flex-1">
        {subtitle && <div className="eyebrow mb-0.5">{subtitle}</div>}
        <div className="font-display text-[30px] leading-none truncate">{title}</div>
      </div>
      {right}
    </div>
  );
}
