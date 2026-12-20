"use client";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import clsx from "clsx";
import { format } from "date-fns";
import { dayTitle, fromKey, greeting, shiftKey, todayKey, weekKeys } from "@/lib/dates";
import { sumEntries } from "@/lib/nutrients";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { haptic } from "@/lib/haptics";
import { Calendar } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";

function Ring({ pct, size = 34, active }: { pct: number; size?: number; active: boolean }) {
  const r = size / 2 - 2;
  const c = 2 * Math.PI * r;
  const over = pct > 1.02;
  return (
    <svg width={size} height={size} className="absolute inset-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={active ? "rgb(255 255 255 / 0.5)" : "rgb(43 35 32 / 0.06)"} strokeWidth="2" />
      {pct > 0 && (
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={over ? "var(--coral)" : "url(#ringGrad)"} strokeWidth="2.2" strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, pct)) }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      )}
    </svg>
  );
}

export function DayHeader() {
  const date = useUI((s) => s.date);
  const dir = useUI((s) => s.direction);
  const setDate = useUI((s) => s.setDate);
  const open = useUI((s) => s.open);
  const name = useOlive((s) => s.profile.name);
  const days = useOlive((s) => s.days);
  const goal = useOlive((s) => s.goals.calories);
  const today = todayKey();
  const week = weekKeys(date);
  const isToday = date === today;

  const onWeekSwipe = (_: unknown, i: PanInfo) => {
    if (i.offset.x < -50 || i.velocity.x < -400) { haptic("soft"); setDate(shiftKey(date, 7)); }
    else if (i.offset.x > 50 || i.velocity.x > 400) { haptic("soft"); setDate(shiftKey(date, -7)); }
  };

  return (
    <header className="relative z-10 px-5" style={{ paddingTop: "calc(var(--safe-top) + 18px)" }}>
      <div className="flex items-start justify-between">
        <button className="min-w-0 text-left" onClick={() => open({ type: "calendar" })} data-testid="day-title">
          <div className="eyebrow h-4 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={date + "e"} className="block" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
                {isToday ? `${greeting()}${name ? `, ${name}` : ""}` : format(fromKey(date), "EEEE, MMMM d")}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="relative h-[46px] overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.h1
                key={date}
                custom={dir}
                className="font-display text-[44px] leading-[46px] whitespace-nowrap"
                variants={{
                  enter: (d: number) => ({ x: d * 40, opacity: 0, filter: "blur(6px)" }),
                  center: { x: 0, opacity: 1, filter: "blur(0px)" },
                  exit: (d: number) => ({ x: d * -40, opacity: 0, filter: "blur(6px)" }),
                }}
                initial="enter" animate="center" exit="exit"
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
              >
                {isToday ? "Today" : dayTitle(date) === format(fromKey(date), "EEEE") ? format(fromKey(date), "MMM d") : dayTitle(date)}
              </motion.h1>
            </AnimatePresence>
          </div>
        </button>
        <div className="flex items-center gap-2 pt-1">
          {!isToday && (
            <Pressable onClick={() => setDate(today)} className="glass rounded-full px-3 py-2 text-[12.5px] font-medium" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
              Today
            </Pressable>
          )}
          <Pressable aria-label="Calendar" onClick={() => open({ type: "calendar" })} className="glass grid h-10 w-10 place-items-center rounded-full">
            <Calendar size={19} />
          </Pressable>
          <Pressable aria-label="Settings" onClick={() => open({ type: "settings" })} className="grid h-10 w-10 place-items-center rounded-full font-display text-[19px] text-[#6b3a36] shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_6px_16px_-6px_rgb(226_140_140/0.6)]" style={{ background: "linear-gradient(160deg,#f8dcd6,#eab7b2)" }}>
            {(name || "O").slice(0, 1).toUpperCase()}
          </Pressable>
        </div>
      </div>

      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f2b89c" />
            <stop offset="1" stopColor="#e2848b" />
          </linearGradient>
        </defs>
      </svg>

      <motion.div className="mt-4 flex justify-between touch-pan-y" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25} onDragEnd={onWeekSwipe} data-testid="week-strip">
        {week.map((k) => {
          const active = k === date;
          const pct = sumEntries(days[k] ?? []).calories / goal;
          return (
            <button key={k} onClick={() => { haptic("tick"); setDate(k); }} className="relative flex w-[44px] flex-col items-center gap-1.5 py-1.5" aria-label={format(fromKey(k), "EEEE MMMM d")} aria-current={active}>
              {active && (
                <motion.div layoutId="week-pill" className="absolute inset-0 rounded-[18px]" style={{ background: "linear-gradient(180deg,#3a2f2b,#241c19)", boxShadow: "0 10px 20px -8px rgb(43 35 32 / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.15)" }} transition={{ type: "spring", stiffness: 480, damping: 34 }} />
              )}
              <span className={clsx("relative text-[10.5px] font-medium tracking-wider", active ? "text-white/60" : "text-ink-3")}>{format(fromKey(k), "EEEEE")}</span>
              <span className="relative grid h-[34px] w-[34px] place-items-center">
                <Ring pct={pct} active={active} />
                <span className={clsx("num text-[13.5px] font-medium", active ? "text-white" : k > today ? "text-ink-3" : "text-ink")}>{format(fromKey(k), "d")}</span>
              </span>
              {k === today && !active && <span className="absolute bottom-0 h-1 w-1 rounded-full bg-[var(--rose)]" />}
            </button>
          );
        })}
      </motion.div>
    </header>
  );
}
