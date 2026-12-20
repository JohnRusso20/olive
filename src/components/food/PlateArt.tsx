"use client";
import { memo, useId } from "react";
import { hash } from "@/lib/id";
import type { FoodCategory } from "@/lib/types";
import { PALETTE } from "./palette";

function rng(seed: number) {
  let a = seed || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Smooth closed organic blob path (Catmull–Rom through jittered radial points). */
function blobPath(cx: number, cy: number, r: number, rand: () => number, n = 7) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rand() * 0.3;
    const rr = r * (0.78 + rand() * 0.34);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.86];
  });
  let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d + "Z";
}

type Vessel = "plate" | "bowl" | "cup" | "glass";
const vesselFor = (c: FoodCategory): Vessel =>
  c === "coffee" ? "cup" : c === "drink" ? "glass" : c === "soup" || c === "salad" || c === "grain" ? "bowl" : "plate";

/**
 * Procedural "studio" illustration used before (or instead of) generated photos:
 * a matte ceramic vessel on blush paper with soft clay-like food shapes.
 * Deterministic per food name so the same food always looks the same.
 */
export const PlateArt = memo(function PlateArt({ name, category = "dish", className }: { name: string; category?: FoodCategory; className?: string }) {
  const id = useId().replace(/:/g, "");
  const seed = hash(name.toLowerCase());
  const rand = rng(seed);
  const pal = PALETTE[category] ?? PALETTE.dish;
  const vessel = vesselFor(category);
  const blobs = vessel === "plate" || vessel === "bowl"
    ? Array.from({ length: 3 + Math.floor(rand() * 3) }, (_, i) => {
        const a = rand() * Math.PI * 2, dist = i === 0 ? 0 : 7 + rand() * 9;
        const cx = 50 + Math.cos(a) * dist, cy = (vessel === "bowl" ? 50 : 51) + Math.sin(a) * dist * 0.8;
        const r = i === 0 ? 13 + rand() * 4 : 6 + rand() * 6;
        return { d: blobPath(cx, cy, r, rand), color: pal[i % pal.length], hx: cx - r * 0.35, hy: cy - r * 0.4, hr: r * 0.25 };
      })
    : [];

  return (
    <svg viewBox="0 0 100 100" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id={`bg${id}`} cx="35%" cy="25%" r="90%">
          <stop offset="0" stopColor="#fff9f5" />
          <stop offset="1" stopColor="#f1e2da" />
        </radialGradient>
        <radialGradient id={`pl${id}`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.75" stopColor="#f7f2ee" />
          <stop offset="1" stopColor="#e8dfd8" />
        </radialGradient>
        <filter id={`sh${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2" /></filter>
        {pal.map((c, i) => (
          <radialGradient key={i} id={`f${id}${i}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.35" stopColor={c} />
            <stop offset="1" stopColor={c} stopOpacity="1" style={{ filter: "brightness(0.8)" }} />
          </radialGradient>
        ))}
        <linearGradient id={`liq${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal[1]} />
          <stop offset="1" stopColor={pal[0]} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg${id})`} />
      {vessel === "plate" && (
        <>
          <ellipse cx="53" cy="62" rx="34" ry="10" fill="#8a5a48" opacity="0.18" filter={`url(#sh${id})`} />
          <circle cx="50" cy="51" r="35" fill={`url(#pl${id})`} />
          <circle cx="50" cy="51" r="26" fill="none" stroke="#e4d9d1" strokeWidth="0.8" opacity="0.8" />
          <path d="M24 38 A30 30 0 0 1 46 20" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.9" />
        </>
      )}
      {vessel === "bowl" && (
        <>
          <ellipse cx="53" cy="70" rx="32" ry="9" fill="#8a5a48" opacity="0.2" filter={`url(#sh${id})`} />
          <path d="M16 46 Q18 76 50 77 Q82 76 84 46 Z" fill={`url(#pl${id})`} />
          <ellipse cx="50" cy="46" rx="34" ry="13" fill="#f4ede8" />
          <ellipse cx="50" cy="47" rx="29" ry="10" fill={pal[2]} opacity="0.55" />
        </>
      )}
      {blobs.map((b, i) => (
        <g key={i} transform={vessel === "bowl" ? "translate(0,-4) scale(1,0.55) translate(0,38)" : undefined}>
          <path d={b.d} fill={`url(#f${id}${i % pal.length})`} />
          <circle cx={b.hx} cy={b.hy} r={b.hr} fill="#fff" opacity="0.35" />
        </g>
      ))}
      {vessel === "cup" && (
        <>
          <ellipse cx="52" cy="78" rx="30" ry="7" fill="#8a5a48" opacity="0.2" filter={`url(#sh${id})`} />
          <ellipse cx="50" cy="76" rx="27" ry="6" fill={`url(#pl${id})`} />
          <path d="M28 40 L32 70 Q50 78 68 70 L72 40 Z" fill={`url(#pl${id})`} />
          <path d="M71 46 Q84 48 80 58 Q77 64 68 63" fill="none" stroke="#efe7e1" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="50" cy="40" rx="22" ry="6.5" fill="#efe7e1" />
          <ellipse cx="50" cy="40.5" rx="19.5" ry="5.2" fill={pal[2]} />
          <path d={`M44 40 q6 -5 12 0 q-6 3.5 -12 0z`} fill={pal[3]} opacity="0.9" />
          <path d="M33 48 Q35 62 40 68" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.8" />
        </>
      )}
      {vessel === "glass" && (
        <>
          <ellipse cx="52" cy="80" rx="22" ry="5" fill="#8a5a48" opacity="0.18" filter={`url(#sh${id})`} />
          <path d="M33 24 L37 78 Q50 82 63 78 L67 24 Z" fill="#ffffff" opacity="0.55" />
          <path d="M34.4 40 L37 78 Q50 82 63 78 L65.6 40 Q50 44 34.4 40Z" fill={`url(#liq${id})`} opacity="0.92" />
          <ellipse cx="50" cy="40.5" rx="15.6" ry="3" fill={pal[1]} opacity="0.9" />
          <ellipse cx="50" cy="24" rx="17" ry="3.6" fill="none" stroke="#fff" strokeWidth="1" opacity="0.9" />
          <path d="M38 30 L41 74" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          {[0, 1, 2].map((i) => <circle key={i} cx={44 + rand() * 12} cy={52 + rand() * 20} r={0.9 + rand()} fill="#fff" opacity="0.6" />)}
        </>
      )}
    </svg>
  );
});
