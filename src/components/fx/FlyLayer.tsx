"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { fx, type FxEvents } from "@/lib/fx";
import { uid } from "@/lib/id";
import { FoodImage } from "../food/FoodImage";

type FlyEvent = FxEvents["fly"];
interface Flight extends FlyEvent { id: string; to: { x: number; y: number }; origin: { x: number; y: number } }

/** When food is logged from a sheet, a little plate arcs into the orb and splashes it. */
export function FlyLayer() {
  const [flights, setFlights] = useState<Flight[]>([]);
  useEffect(() => fx.on("fly", (e) => {
    const frame = document.querySelector(".frame")?.getBoundingClientRect();
    const orb = document.querySelector("[data-orb]")?.getBoundingClientRect();
    if (!frame || !orb) { fx.emit("splash", { strength: 1 }); return; }
    setFlights((f) => [...f, {
      ...e, id: uid(),
      origin: { x: e.from.left + e.from.width / 2 - frame.left, y: e.from.top + e.from.height / 2 - frame.top },
      to: { x: orb.left + orb.width / 2 - frame.left, y: orb.top + orb.height * 0.62 - frame.top },
    }]);
  }), []);

  return (
    <div className="pointer-events-none absolute inset-0 z-[60]">
      <AnimatePresence>
        {flights.map((f) => {
          const midX = (f.origin.x + f.to.x) / 2 + 30;
          const midY = Math.min(f.origin.y, f.to.y) - 90;
          return (
            <motion.div
              key={f.id}
              className="absolute left-0 top-0 h-14 w-14 overflow-hidden rounded-[18px] shadow-[0_12px_30px_-8px_rgb(80_40_30/0.5)]"
              initial={{ x: f.origin.x - 28, y: f.origin.y - 28, scale: 1, opacity: 1, rotate: 0 }}
              animate={{ x: [f.origin.x - 28, midX - 28, f.to.x - 28], y: [f.origin.y - 28, midY - 28, f.to.y - 28], scale: [1, 1.15, 0.25], rotate: [0, -8, 12], opacity: [1, 1, 0] }}
              transition={{ duration: 0.85, times: [0, 0.45, 1], ease: [0.45, 0, 0.2, 1] }}
              onAnimationComplete={() => { fx.emit("splash", { strength: 1 }); setFlights((x) => x.filter((y) => y.id !== f.id)); }}
            >
              <FoodImage name={f.foodName} category={f.category} className="h-full w-full" noGenerate />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
