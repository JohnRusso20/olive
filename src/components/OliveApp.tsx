"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { todayKey } from "@/lib/dates";
import { useFeatures } from "@/services/features";
import { registerSW, scheduleReminders } from "@/services/reminders";
import { seedSampleDays } from "@/services/sample";
import { useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { AgentDock } from "./agent/AgentDock";
import { DayView } from "./day/DayView";
import { Aurora } from "./fx/Aurora";
import { FlyLayer } from "./fx/FlyLayer";
import { Onboarding } from "./settings/Onboarding";
import { SheetHost } from "./SheetHost";
import { Toasts } from "./ui/Toasts";

/** Wait for the persisted store to rehydrate before rendering (avoids flashes). */
function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => {
    const done = () => setH(true);
    if (useOlive.persist.hasHydrated()) done();
    return useOlive.persist.onFinishHydration(done);
  }, []);
  return h;
}

export default function OliveApp() {
  const hydrated = useHydrated();
  const onboarded = useOlive((s) => s.profile.onboarded);
  const reminders = useOlive((s) => s.reminders);
  const sheets = useUI((s) => s.sheets);
  const loadFeatures = useFeatures((s) => s.load);

  useEffect(() => { loadFeatures(); registerSW(); }, [loadFeatures]);
  useEffect(() => { if (hydrated) scheduleReminders(reminders); }, [hydrated, reminders]);

  // ?demo=1 → seed sample history (handy for showing off the calendar)
  useEffect(() => {
    if (!hydrated) return;
    const q = new URLSearchParams(location.search);
    if (q.get("demo") === "1" && !Object.keys(useOlive.getState().days).length) seedSampleDays();
  }, [hydrated]);

  // keep "today" fresh across midnight when the app stays open
  useEffect(() => {
    const t = setInterval(() => {
      const ui = useUI.getState();
      if (ui.date !== todayKey() && document.hidden) ui.setDate(todayKey());
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  const covered = sheets.length > 0 && sheets[sheets.length - 1].type !== "camera";

  return (
    <MotionConfig reducedMotion="user">
      <div className="stage">
        <div className="frame">
          <Aurora />
          {hydrated && (
            <AnimatePresence mode="wait">
              {!onboarded ? (
                <Onboarding key="onboarding" />
              ) : (
                <motion.div
                  key="app"
                  className="absolute inset-0 overflow-hidden"
                  initial={{ opacity: 0, scale: 1.04, filter: "blur(12px)" }}
                  animate={{
                    opacity: 1,
                    scale: covered ? 0.93 : 1,
                    y: covered ? 8 : 0,
                    borderRadius: covered ? 38 : 0,
                    filter: covered ? "blur(0px) brightness(0.97)" : "blur(0px) brightness(1)",
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 34 }}
                  style={{ transformOrigin: "50% 0%" }}
                >
                  <DayView />
                  <AgentDock />
                </motion.div>
              )}
            </AnimatePresence>
          )}
          <SheetHost />
          <FlyLayer />
          <Toasts />
        </div>
      </div>
    </MotionConfig>
  );
}
