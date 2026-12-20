"use client";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { hexToRgb, prefersReducedMotion } from "@/gl/core";
import { ORB_FRAG } from "@/gl/shaders/orb";
import { useShaderCanvas } from "@/gl/useShaderCanvas";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { fmtKcal } from "@/lib/nutrients";
import { useUI } from "@/store/useUI";
import { AnimatedNumber } from "../ui/AnimatedNumber";

const COL_A = hexToRgb("#f8d2bd");
const COL_B = hexToRgb("#e78e95");
const COL_C = hexToRgb("#e7766a");

/**
 * The hero: a glass orb filled with liquid up to today's calories.
 * Physics: the fill level, slosh tilt and wave energy are damped springs.
 * Swiping days sloshes it, logging food splashes it, dragging tilts it.
 */
export function LiquidOrb({ eaten, goal, size = 236, decorative = false }: { eaten: number; goal: number; size?: number; decorative?: boolean }) {
  const mode = useUI((s) => s.orbMode);
  const toggle = useUI((s) => s.toggleOrbMode);
  const fill = goal > 0 ? eaten / goal : 0;
  const sim = useRef({ fill: 0, vel: 0, tilt: 0, tiltVel: 0, energy: 0.6, pointer: [0, 0], target: fill });
  useEffect(() => { sim.current.target = fill; }, [fill]);
  const reduced = useRef(false);
  useEffect(() => { reduced.current = prefersReducedMotion(); }, []);

  const { canvasRef } = useShaderCanvas(ORB_FRAG, ({ p, gl, time, dt, width, height }) => {
    const s = sim.current;
    // fill: underdamped spring → overshoots a little, like liquid settling
    const acc = 70 * (s.target - s.fill) - 8 * s.vel;
    s.vel += acc * dt; s.fill += s.vel * dt;
    const tacc = -38 * s.tilt - 4.2 * s.tiltVel;
    s.tiltVel += tacc * dt; s.tilt += s.tiltVel * dt;
    s.tilt = Math.max(-0.6, Math.min(0.6, s.tilt));
    s.energy += ((reduced.current ? 0.05 : 0.14) - s.energy) * Math.min(1, dt * 1.1);
    gl.uniform2f(p.loc("u_res"), width, height);
    gl.uniform1f(p.loc("u_time"), time);
    gl.uniform1f(p.loc("u_fill"), Math.max(0, s.fill));
    gl.uniform1f(p.loc("u_tilt"), s.tilt);
    gl.uniform1f(p.loc("u_energy"), Math.min(1.2, s.energy + Math.abs(s.vel) * 0.8));
    gl.uniform1f(p.loc("u_over"), Math.max(0, Math.min(1, (s.fill - 1) * 8)));
    gl.uniform3f(p.loc("u_colA"), ...COL_A);
    gl.uniform3f(p.loc("u_colB"), ...COL_B);
    gl.uniform3f(p.loc("u_colC"), ...COL_C);
    gl.uniform2f(p.loc("u_pointer"), s.pointer[0], s.pointer[1]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  });

  useEffect(() => {
    const a = fx.on("splash", ({ strength }) => { sim.current.energy += 0.9 * strength; sim.current.tiltVel += (Math.random() - 0.5) * 2.4 * strength; });
    const b = fx.on("slosh", ({ velocity }) => { sim.current.tiltVel += Math.max(-4, Math.min(4, -velocity / 500)); sim.current.energy += 0.3; });
    return () => { a(); b(); };
  }, []);

  const drag = useRef<{ x: number; t: number } | null>(null);
  const over = eaten > goal;
  const left = Math.max(0, goal - eaten);
  const big = mode === "left" ? (over ? eaten - goal : left) : eaten;
  const label = mode === "left" ? (over ? "calories over" : "calories left") : "calories eaten";

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      {/* contact shadow + halo */}
      <div className="absolute left-1/2 -translate-x-1/2 rounded-[50%] blur-xl" style={{ bottom: -size * 0.06, width: size * 0.62, height: size * 0.12, background: "rgb(200 110 100 / 0.28)" }} />
      <div className="absolute inset-[6%] rounded-full" style={{ boxShadow: "0 30px 60px -20px rgb(226 140 140 / 0.45), 0 0 0 1px rgb(255 255 255 / 0.35)" }} />
      <motion.button
        type="button"
        data-orb
        aria-label={`${fmtKcal(big)} ${label}. Tap to switch.`}
        className="absolute inset-0 rounded-full outline-none"
        whileTap={{ scale: 0.965 }}
        transition={{ type: "spring", stiffness: 500, damping: 18 }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          sim.current.pointer = [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
          if (drag.current) {
            const now = performance.now();
            const v = (e.clientX - drag.current.x) / Math.max(1, now - drag.current.t);
            sim.current.tiltVel += v * 0.9;
            sim.current.energy += Math.abs(v) * 0.05;
            drag.current = { x: e.clientX, t: now };
          }
        }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, t: performance.now() }; }}
        onPointerUp={() => { drag.current = null; }}
        onPointerLeave={() => { drag.current = null; sim.current.pointer = [0, 0]; }}
        onClick={() => { haptic("soft"); if (!decorative) toggle(); sim.current.energy += 0.5; sim.current.tiltVel += 1.2; }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        {!decorative && <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[60px] leading-none tracking-[-0.02em] text-ink drop-shadow-[0_1px_0_rgb(255_255_255/0.6)]">
            <AnimatedNumber value={big} />
          </span>
          <motion.span key={label} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`mt-1.5 text-[12.5px] font-medium tracking-wide ${over && mode === "left" ? "text-[#6e2d27]" : "text-ink-2"}`}>
            {label}
          </motion.span>
        </span>}
      </motion.button>
    </div>
  );
}
