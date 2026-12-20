"use client";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import clsx from "clsx";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { useMemo, useState } from "react";
import { fromKey, shiftKey, toKey, todayKey } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { fmtKcal, sumEntries } from "@/lib/nutrients";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { ChevronLeft, ChevronRight } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Sheet } from "../ui/Sheet";

function DayRing({ pct, size = 38 }: { pct: number; size?: number }) {
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  const over = pct > 1.05;
  const near = pct >= 0.85 && !over;
  return (
    <svg width={size} height={size} className="absolute inset-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill={pct > 0 ? (near ? "rgb(134 178 127 / 0.14)" : over ? "rgb(231 118 106 / 0.1)" : "rgb(226 132 139 / 0.08)") : "none"} stroke="rgb(43 35 32 / 0.06)" strokeWidth="2.5" />
      {pct > 0 && (
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? "var(--coral)" : near ? "var(--c-fiber)" : "url(#calGrad)"} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.min(1, pct)) }} transition={{ type: "spring", stiffness: 90, damping: 18, delay: 0.1 }} />
      )}
    </svg>
  );
}

export function CalendarSheet({ id, depth }: { id: string; depth: number }) {
  const date = useUI((s) => s.date);
  const setDate = useUI((s) => s.setDate);
  const close = useUI((s) => s.close);
  const days = useOlive((s) => s.days);
  const goal = useOlive((s) => s.goals.calories);
  const [month, setMonth] = useState(() => startOfMonth(fromKey(date)));
  const [dir, setDir] = useState(0);
  const today = todayKey();

  const grid = useMemo(() => eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }), [month]);

  const stats = useMemo(() => {
    const inMonth = grid.filter((d) => isSameMonth(d, month)).map(toKey).filter((k) => (days[k] ?? []).length);
    const totals = inMonth.map((k) => sumEntries(days[k]).calories);
    const avg = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
    const onTarget = totals.filter((t) => t >= goal * 0.85 && t <= goal * 1.05).length;
    let streak = 0;
    let k = (days[today] ?? []).length ? today : shiftKey(today, -1);
    while ((days[k] ?? []).length && streak < 999) { streak++; k = shiftKey(k, -1); }
    return { logged: inMonth.length, avg, onTarget, streak };
  }, [grid, month, days, goal, today]);

  const go = (n: number) => { haptic("tick"); setDir(n); setMonth((m) => addMonths(m, n)); };
  const onSwipe = (_: unknown, i: PanInfo) => { if (i.offset.x < -60) go(1); else if (i.offset.x > 60) go(-1); };

  return (
    <Sheet id={id} depth={depth} detent="auto">
      <svg width="0" height="0" className="absolute"><defs><linearGradient id="calGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2b89c" /><stop offset="1" stopColor="#e2848b" /></linearGradient></defs></svg>
      <div className="px-5 pb-[calc(var(--safe-bottom)+24px)]">
        <div className="flex items-center justify-between pb-4 pt-1">
          <div className="relative h-[34px] min-w-0 flex-1 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div key={month.toISOString()} custom={dir} className="font-display text-[32px] leading-[34px]"
                initial={{ y: dir * 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -dir * 20, opacity: 0 }} transition={{ type: "spring", stiffness: 400, damping: 34 }}>
                {format(month, "MMMM")} <span className="text-ink-3">{format(month, "yyyy")}</span>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex gap-1.5">
            <Pressable aria-label="Previous month" onClick={() => go(-1)} className="grid h-9 w-9 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><ChevronLeft size={18} /></Pressable>
            <Pressable aria-label="Next month" onClick={() => go(1)} className="grid h-9 w-9 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><ChevronRight size={18} /></Pressable>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2">
          {[
            { label: "Avg / day", value: stats.avg ? fmtKcal(stats.avg) : "—", unit: stats.avg ? "kcal" : "" },
            { label: "Days logged", value: String(stats.logged), unit: "" },
            { label: "Streak", value: String(stats.streak), unit: stats.streak === 1 ? "day" : "days" },
          ].map((s) => (
            <div key={s.label} className="card rounded-[20px] px-3 py-2.5">
              <div className="text-[11px] text-ink-3">{s.label}</div>
              <div className="num mt-0.5 text-[19px] font-medium">{s.value} <span className="text-[11px] font-normal text-ink-3">{s.unit}</span></div>
            </div>
          ))}
        </div>

        <div className="mb-1.5 grid grid-cols-7 text-center">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i} className="text-[11px] font-medium text-ink-3">{d}</div>)}
        </div>
        <motion.div drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} onDragEnd={onSwipe} className="touch-pan-y">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div key={month.toISOString()} custom={dir} className="grid grid-cols-7 gap-y-1.5"
              initial={{ x: dir * 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -dir * 60, opacity: 0 }} transition={{ type: "spring", stiffness: 360, damping: 34 }}>
              {grid.map((d, i) => {
                const k = toKey(d);
                const inMonth = isSameMonth(d, month);
                const pct = sumEntries(days[k] ?? []).calories / goal;
                const selected = k === date;
                const future = k > today;
                return (
                  <motion.button
                    key={k}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: inMonth ? (future ? 0.35 : 1) : 0.18, scale: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 28, delay: i * 0.008 }}
                    whileTap={{ scale: 0.85 }}
                    onClick={() => { haptic("soft"); setDate(k); setTimeout(() => close(id), 120); }}
                    className="flex justify-center"
                    aria-label={format(d, "EEEE MMMM d")}
                    data-testid={`cal-${k}`}
                  >
                    <span className={clsx("relative grid h-[38px] w-[38px] place-items-center rounded-full", selected && "bg-ink text-white", k === today && !selected && "ring-1 ring-[var(--rose)]")}>
                      {!selected && <DayRing pct={inMonth ? pct : 0} />}
                      <span className="num relative text-[13.5px] font-medium">{format(d, "d")}</span>
                    </span>
                  </motion.button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <div className="mt-5 flex items-center justify-center gap-4 text-[11.5px] text-ink-3">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "#e2848b" }} /> Logged</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--c-fiber)]" /> Near goal</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--coral)]" /> Over</span>
        </div>
      </div>
    </Sheet>
  );
}
