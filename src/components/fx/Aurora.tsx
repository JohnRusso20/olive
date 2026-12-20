"use client";
import { hexToRgb } from "@/gl/core";
import { AURORA_FRAG } from "@/gl/shaders/aurora";
import { useShaderCanvas } from "@/gl/useShaderCanvas";

const BG = hexToRgb("#f7f1ec"), C1 = hexToRgb("#f5d4cf"), C2 = hexToRgb("#e8e1f5"), C3 = hexToRgb("#f9e3cb");

/** Slow, silky pastel field behind everything. Rendered at low resolution + low fps. */
export function Aurora() {
  const { canvasRef } = useShaderCanvas(
    AURORA_FRAG,
    ({ p, gl, time, width, height }) => {
      gl.uniform2f(p.loc("u_res"), width, height);
      gl.uniform1f(p.loc("u_time"), time);
      gl.uniform3f(p.loc("u_bg"), ...BG);
      gl.uniform3f(p.loc("u_c1"), ...C1);
      gl.uniform3f(p.loc("u_c2"), ...C2);
      gl.uniform3f(p.loc("u_c3"), ...C3);
    },
    { dpr: 0.35, fps: 20 },
  );
  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ background: "var(--bg)" }} />;
}
