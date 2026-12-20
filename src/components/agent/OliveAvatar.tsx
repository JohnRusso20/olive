"use client";
import { motion } from "motion/react";

/** Olive's little glass-pearl avatar; it glows faster while she's thinking. */
export function OliveAvatar({ size = 32, thinking = false }: { size?: number; thinking?: boolean }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <motion.span
        className="absolute inset-[-30%] rounded-full"
        style={{ background: "radial-gradient(circle, rgb(236 150 150 / 0.45), transparent 65%)" }}
        animate={{ scale: thinking ? [1, 1.25, 1] : [1, 1.08, 1], opacity: thinking ? [0.7, 1, 0.7] : [0.5, 0.75, 0.5] }}
        transition={{ duration: thinking ? 1.1 : 3.2, repeat: Infinity, ease: "easeInOut" }}
      />
      <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 34% 28%, #fff 0%, #fbe1d4 18%, #f0a9a4 55%, #d97d86 100%)", boxShadow: "inset 0 -3px 6px rgb(150 60 70 / 0.25), 0 4px 10px -4px rgb(200 100 100 / 0.6)" }} />
      <span className="absolute rounded-full bg-white/80" style={{ width: size * 0.26, height: size * 0.16, left: size * 0.2, top: size * 0.18, filter: "blur(0.5px)", transform: "rotate(-30deg)" }} />
    </span>
  );
}
