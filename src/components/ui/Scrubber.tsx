"use client";
import { animate, motion, useMotionValue, useMotionValueEvent } from "motion/react";
import { useEffect, useRef } from "react";
import { haptic } from "@/lib/haptics";

const PX = 16;

/**
 * Horizontal ruler for picking a portion. Fling it and it glides, then snaps to
 * the nearest step with a haptic tick for every step it passes.
 */
export function Scrubber({ value, onChange, min = 0.25, max = 8, step = 0.25 }: { value: number; onChange(v: number): void; min?: number; max?: number; step?: number }) {
  const count = Math.round((max - min) / step);
  const toX = (v: number) => -Math.round((v - min) / step) * PX;
  const x = useMotionValue(toX(value));
  const last = useRef(value);
  const dragging = useRef(false);

  useEffect(() => {
    if (!dragging.current && Math.abs(value - last.current) > 1e-6) {
      last.current = value;
      animate(x, toX(value), { type: "spring", stiffness: 400, damping: 38 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useMotionValueEvent(x, "change", (v) => {
    const idx = Math.min(count, Math.max(0, Math.round(-v / PX)));
    const val = Math.round((min + idx * step) * 100) / 100;
    if (val !== last.current) { last.current = val; haptic("tick"); onChange(val); }
  });

  return (
    <div className="relative h-16 select-none overflow-hidden touch-pan-y" style={{ maskImage: "linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)" }}>
      <div className="pointer-events-none absolute left-1/2 top-1 z-10 h-11 w-[3px] -translate-x-1/2 rounded-full bg-[var(--rose)] shadow-[0_0_12px_rgb(226_140_140/0.6)]" />
      <motion.div
        className="absolute left-1/2 top-0 h-full cursor-grab active:cursor-grabbing"
        style={{ x, width: count * PX + 2 }}
        drag="x"
        dragConstraints={{ left: -count * PX, right: 0 }}
        dragElastic={0.12}
        dragTransition={{ power: 0.3, timeConstant: 220, modifyTarget: (t) => Math.round(t / PX) * PX, bounceStiffness: 400, bounceDamping: 30 }}
        onDragStart={() => (dragging.current = true)}
        onDragTransitionEnd={() => (dragging.current = false)}
        data-testid="scrubber"
      >
        {Array.from({ length: count + 1 }, (_, i) => {
          const v = min + i * step;
          const major = Math.abs(v - Math.round(v)) < 1e-6;
          const half = Math.abs(v * 2 - Math.round(v * 2)) < 1e-6;
          return (
            <div key={i} className="absolute top-2 flex -translate-x-1/2 flex-col items-center" style={{ left: i * PX }}>
              <div className="w-[1.5px] rounded-full bg-[var(--ink)]" style={{ height: major ? 26 : half ? 17 : 11, opacity: major ? 0.55 : 0.2 }} />
              {major && <div className="num mt-1.5 text-[11px] text-ink-3">{v}</div>}
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
