"use client";
import { motion } from "motion/react";
import { memo } from "react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const Digit = memo(function Digit({ d }: { d: number }) {
  return (
    <span className="relative inline-block overflow-hidden align-top" style={{ height: "1em" }}>
      <motion.span
        className="flex flex-col"
        initial={false}
        animate={{ y: `${-d}em` }}
        transition={{ type: "spring", stiffness: 260, damping: 26, mass: 0.9 }}
      >
        {DIGITS.map((n) => (
          <span key={n} className="block text-center" style={{ height: "1em", lineHeight: "1em" }}>{n}</span>
        ))}
      </motion.span>
    </span>
  );
});

/** Odometer-style number: each digit rolls on its own spring. */
export function AnimatedNumber({ value, format = (n) => Math.round(n).toLocaleString("en-US"), className }: { value: number; format?: (n: number) => string; className?: string }) {
  const chars = format(value).split("");
  return (
    <span className={className} style={{ display: "inline-flex", lineHeight: "1em", fontVariantNumeric: "tabular-nums" }} aria-label={format(value)}>
      {chars.map((c, i) => {
        const k = chars.length - i;
        return /\d/.test(c) ? <Digit key={`d${k}`} d={+c} /> : <span key={`s${k}`} style={{ height: "1em" }}>{c}</span>;
      })}
    </span>
  );
}
