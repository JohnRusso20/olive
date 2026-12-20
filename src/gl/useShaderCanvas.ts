"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createProgram, getGL, type Program } from "./core";

export interface FrameCtx {
  p: Program;
  gl: WebGLRenderingContext;
  time: number;
  dt: number;
  width: number;
  height: number;
}

/**
 * Drives a fragment shader on a canvas. Pauses when offscreen or the tab is hidden.
 * `frame` returns false to request no further frames (idle) until `wake()` is called.
 */
export function useShaderCanvas(
  frag: string,
  frame: (ctx: FrameCtx) => boolean | void,
  opts: { dpr?: number; fps?: number } = {},
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(frame);
  useLayoutEffect(() => { frameRef.current = frame; });
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = getGL(canvas);
    if (!gl) { canvas.dataset.nogl = "1"; return; }
    if (gl.isContextLost()) { canvas.dataset.nogl = "1"; return; }
    let p: Program;
    try { p = createProgram(gl, frag); } catch (e) { console.warn(e); canvas.dataset.nogl = "1"; return; }
    canvas.dataset.ready = "1";
    const dprCap = opts.dpr ?? 2;
    const minDt = opts.fps ? 1000 / opts.fps : 0;
    let raf = 0, visible = true, running = false, last = performance.now(), lastDraw = 0;
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    };

    const loop = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) { running = false; return; }
      if (minDt && now - lastDraw < minDt - 1) { raf = requestAnimationFrame(loop); return; }
      lastDraw = now;
      resize();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      gl.viewport(0, 0, canvas.width, canvas.height);
      p.use();
      const keep = frameRef.current({ p, gl, time: (now - start) / 1000, dt, width: canvas.width, height: canvas.height });
      p.draw();
      if (keep === false) { running = false; return; }
      raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (running) return;
      running = true; last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    wakeRef.current = wake;

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
    io.observe(canvas);
    const onVis = () => !document.hidden && wake();
    document.addEventListener("visibilitychange", onVis);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      // Don't force-lose the context: StrictMode remounts reuse the same canvas/context.
      if (!gl.isContextLost()) p.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frag]);

  return { canvasRef, wake: () => wakeRef.current() };
}
