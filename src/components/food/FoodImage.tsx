"use client";
import { motion } from "motion/react";
import clsx from "clsx";
import { memo, useEffect, useRef, useState } from "react";
import { sharedRenderer } from "@/gl/sharedRenderer";
import { hash } from "@/lib/id";
import { inferCategory } from "@/lib/search";
import type { FoodCategory } from "@/lib/types";
import { markSeen, useFoodImage } from "@/services/foodImages";
import { tintFor } from "./palette";
import { PlateArt } from "./PlateArt";

/** Canvas bound to the shared WebGL renderer: marbles while generating, then dissolves the photo in. */
function DevelopCanvas({ seedKey, tint, revealUrl, onRevealed }: { seedKey: string; tint: string; revealUrl?: string; onRevealed?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const idRef = useRef<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const r = sharedRenderer();
    const id = r.register(ref.current, { seed: (hash(seedKey) % 1000) / 1000, tint });
    if (id === null) { setFailed(true); return; }
    idRef.current = id;
    return () => { r.unregister(id); idRef.current = null; };
  }, [seedKey, tint]);

  useEffect(() => {
    if (!revealUrl) return;
    if (failed || idRef.current === null) { onRevealed?.(); return; }
    const img = new Image();
    img.onload = () => idRef.current !== null ? sharedRenderer().reveal(idRef.current, img, 1500, onRevealed) : onRevealed?.();
    img.onerror = () => onRevealed?.();
    img.src = revealUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealUrl, failed]);

  if (failed) return <div className="absolute inset-[-20%] shimmer-fallback opacity-70" />;
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}

/**
 * The visual for a food. Shows a generated studio photo when available, the
 * procedural plate otherwise, and a shader "developing" state while generating.
 */
export const FoodImage = memo(function FoodImage({ name, category, className, noGenerate }: { name: string; category?: FoodCategory; className?: string; noGenerate?: boolean }) {
  const cat = category ?? inferCategory(name);
  const img = useFoodImage(name, cat, !noGenerate);
  const [revealed, setRevealed] = useState(false);

  const showPhoto = img.url && (img.status === "cached" || revealed);
  const developing = !noGenerate && (img.status === "generating" || (img.status === "fresh" && !revealed));

  return (
    <div className={clsx("relative overflow-hidden bg-[#f3e8e1]", className)} data-img-status={img.status}>
      <PlateArt name={name} category={cat} className="absolute inset-0 h-full w-full" />
      {developing && (
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
          <DevelopCanvas
            seedKey={img.key}
            tint={tintFor(cat)}
            revealUrl={img.status === "fresh" ? img.url : undefined}
            onRevealed={() => { markSeen(img.key); setRevealed(true); }}
          />
        </motion.div>
      )}
      {showPhoto && (
        <motion.img
          src={img.url}
          alt={name}
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          initial={revealed ? false : { opacity: 0, scale: 1.06, filter: "blur(8px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
    </div>
  );
});
