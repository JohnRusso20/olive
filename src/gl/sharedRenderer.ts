"use client";
/**
 * One hidden WebGL context renders the "develop" shader for every visible
 * food tile, copying each frame into the tile's own 2D canvas. This avoids the
 * browser's ~16 live WebGL context limit while letting every thumbnail shimmer.
 */
import { createProgram, getGL, hexToRgb, type Program } from "./core";
import { DEVELOP_FRAG } from "./shaders/develop";

interface Target {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  seed: number;
  tint: [number, number, number];
  tex: WebGLTexture | null;
  progress: number;
  revealStart: number;
  visible: boolean;
  onDone?: () => void;
}

class SharedRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private p: Program | null = null;
  private targets = new Map<number, Target>();
  private raf = 0;
  private next = 1;
  private io: IntersectionObserver | null = null;
  private start = performance.now();
  private lastFrame = 0;
  failed = false;

  private init() {
    if (this.gl || this.failed) return !!this.gl;
    this.canvas = document.createElement("canvas");
    this.gl = getGL(this.canvas, { preserveDrawingBuffer: false, premultipliedAlpha: false });
    if (!this.gl) { this.failed = true; return false; }
    try { this.p = createProgram(this.gl, DEVELOP_FRAG); } catch (e) { console.warn(e); this.failed = true; return false; }
    this.io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        for (const t of this.targets.values()) if (t.canvas === e.target) t.visible = e.isIntersecting;
      }
    });
    return true;
  }

  register(canvas: HTMLCanvasElement, opts: { seed: number; tint: string }): number | null {
    if (!this.init()) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const id = this.next++;
    this.targets.set(id, { canvas, ctx, seed: opts.seed, tint: hexToRgb(opts.tint), tex: null, progress: 0, revealStart: 0, visible: true });
    this.io!.observe(canvas);
    this.kick();
    return id;
  }

  /** Begin the dissolve-in of an image for this target. */
  reveal(id: number, img: HTMLImageElement, duration = 1400, onDone?: () => void) {
    const t = this.targets.get(id);
    const gl = this.gl;
    if (!t || !gl) { onDone?.(); return; }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    } catch { onDone?.(); return; }
    t.tex = tex;
    t.revealStart = performance.now();
    t.onDone = () => onDone?.();
    (t as Target & { duration?: number }).duration = duration;
    this.kick();
  }

  unregister(id: number) {
    const t = this.targets.get(id);
    if (!t) return;
    this.io?.unobserve(t.canvas);
    if (t.tex) this.gl?.deleteTexture(t.tex);
    this.targets.delete(id);
  }

  private kick() {
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (!this.targets.size || !this.gl || !this.p) return;
    const anyRevealing = [...this.targets.values()].some((t) => t.tex);
    // ~30fps while only developing; full rate while revealing
    if (!anyRevealing && now - this.lastFrame < 32) { this.kick(); return; }
    this.lastFrame = now;
    const gl = this.gl, p = this.p, canvas = this.canvas!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    p.use();
    const time = (now - this.start) / 1000;
    for (const [, t] of this.targets) {
      if (!t.visible || document.hidden) continue;
      const w = Math.max(1, Math.round(t.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(t.canvas.clientHeight * dpr));
      if (t.canvas.width !== w || t.canvas.height !== h) { t.canvas.width = w; t.canvas.height = h; }
      if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(p.loc("u_res"), w, h);
      gl.uniform1f(p.loc("u_time"), time);
      gl.uniform1f(p.loc("u_seed"), t.seed);
      gl.uniform3f(p.loc("u_tint"), ...t.tint);
      let progress = 0;
      if (t.tex) {
        const dur = (t as Target & { duration?: number }).duration ?? 1400;
        progress = Math.min(1, (now - t.revealStart) / dur);
        progress = 1 - Math.pow(1 - progress, 3);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.uniform1i(p.loc("u_tex"), 0);
      }
      gl.uniform1f(p.loc("u_hasTex"), t.tex ? 1 : 0);
      gl.uniform1f(p.loc("u_progress"), progress);
      p.draw();
      t.ctx.clearRect(0, 0, w, h);
      t.ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
      if (t.tex && progress >= 1 && t.onDone) { const cb = t.onDone; t.onDone = undefined; cb(); }
    }
    this.kick();
  };
}

let instance: SharedRenderer | null = null;
export const sharedRenderer = () => (instance ??= new SharedRenderer());
