"use client";
import { useEffect, useRef } from "react";
import { SCAN_FRAG } from "@/gl/shaders/scan";
import { useShaderCanvas } from "@/gl/useShaderCanvas";

/** Iridescent scanning light that sweeps the photo while Olive analyzes it. */
export function ScanOverlay({ done }: { done: boolean }) {
  const d = useRef(0);
  const target = useRef(0);
  useEffect(() => { target.current = done ? 1 : 0; }, [done]);
  const { canvasRef } = useShaderCanvas(SCAN_FRAG, ({ p, gl, time, dt, width, height }) => {
    d.current += (target.current - d.current) * Math.min(1, dt * 4);
    gl.uniform2f(p.loc("u_res"), width, height);
    gl.uniform1f(p.loc("u_time"), time);
    gl.uniform1f(p.loc("u_done"), d.current);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return d.current < 0.995;
  }, { dpr: 1 });
  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen" />;
}
