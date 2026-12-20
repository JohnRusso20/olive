"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { estimateCalories, goalsFromPreset, type MacroPreset } from "@/lib/nutrients";
import type { Goals } from "@/lib/types";
import { seedSampleDays } from "@/services/sample";
import { useOlive } from "@/store/useOlive";
import { LiquidOrb } from "../orb/LiquidOrb";
import { ChevronLeft } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Segmented } from "../ui/Segmented";
import { Toggle } from "../ui/Toggle";
import { CalorieDial, PresetPicker } from "./GoalsEditor";

const ACTIVITY = [
  { value: "1.2", label: "Gentle" },
  { value: "1.375", label: "Light" },
  { value: "1.55", label: "Active" },
  { value: "1.725", label: "Very" },
];

/** Four calm steps: hello → name → baseline → balance. */
export function Onboarding() {
  const complete = useOlive((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [name, setName] = useState("");
  const [calories, setCalories] = useState(1800);
  const [preset, setPreset] = useState<MacroPreset>("balanced");
  const [goals, setGoals] = useState<Goals>(goalsFromPreset(1800, "balanced"));
  const [estimate, setEstimate] = useState(false);
  const [est, setEst] = useState({ age: "32", height: "165", weight: "62", activity: "1.375", goal: "maintain" as "lose" | "maintain" | "gain" });
  const [sample, setSample] = useState(false);

  const next = () => { haptic("soft"); setDir(1); setStep((s) => s + 1); };
  const back = () => { haptic("tick"); setDir(-1); setStep((s) => s - 1); };
  const finish = () => {
    haptic("success");
    if (sample) seedSampleDays();
    complete(name.trim(), { ...goals, calories });
  };
  const runEstimate = () => {
    const v = estimateCalories({ age: +est.age || 30, heightCm: +est.height || 165, weightKg: +est.weight || 62, sex: "female", activity: +est.activity, goal: est.goal });
    setCalories(v);
    setGoals(goalsFromPreset(v, preset));
    haptic("success");
  };

  const fill = [0.15, 0.4, 0.68, 0.9][step];

  return (
    <motion.div className="absolute inset-0 flex flex-col" exit={{ opacity: 0, scale: 1.04, filter: "blur(12px)" }} transition={{ duration: 0.5 }} data-testid="onboarding">
      <div className="flex items-center justify-between px-5" style={{ paddingTop: "calc(var(--safe-top) + 16px)" }}>
        <div className="w-10">{step > 0 && <Pressable aria-label="Back" onClick={back} className="glass grid h-10 w-10 place-items-center rounded-full"><ChevronLeft size={19} /></Pressable>}</div>
        <div className="flex gap-1.5">{[0, 1, 2, 3].map((i) => <motion.span key={i} className="h-1.5 rounded-full bg-ink" animate={{ width: i === step ? 22 : 6, opacity: i <= step ? 0.85 : 0.15 }} transition={{ type: "spring", stiffness: 400, damping: 30 }} />)}</div>
        <div className="w-10" />
      </div>

      <div className="mt-4 flex justify-center"><motion.div animate={{ scale: step === 0 ? 1 : 0.62, y: step === 0 ? 20 : -20 }} transition={{ type: "spring", stiffness: 160, damping: 20 }}><LiquidOrb eaten={fill * 100} goal={100} size={230} decorative /></motion.div></div>

      <div className="relative min-h-0 flex-1">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            variants={{ enter: (d: number) => ({ x: d * 60, opacity: 0, filter: "blur(8px)" }), center: { x: 0, opacity: 1, filter: "blur(0px)" }, exit: (d: number) => ({ x: d * -60, opacity: 0, filter: "blur(8px)" }) }}
            initial="enter" animate="center" exit="exit"
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="scroll-y absolute inset-0 px-7 pb-32"
          >
            {step === 0 && (
              <div className="pt-14 text-center">
                <h1 className="font-display text-[54px] leading-[0.95]">Meet <span className="italic">Olive</span></h1>
                <p className="mx-auto mt-4 max-w-[290px] text-[15.5px] leading-relaxed text-ink-2">A calm, beautiful way to keep track of what you eat — talk, snap, or tap. No spreadsheets, no judgement.</p>
              </div>
            )}
            {step === 1 && (
              <div className="pt-6">
                <h2 className="font-display text-[40px] leading-[1.02]">What should I<br /><span className="italic">call you?</span></h2>
                <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && next()} placeholder="Your first name" className="field font-display mt-8 w-full px-5 py-4 text-[28px]" data-testid="onb-name" />
              </div>
            )}
            {step === 2 && (
              <div className="pt-2">
                <h2 className="font-display text-[38px] leading-[1.02]">Your daily<br /><span className="italic">baseline</span></h2>
                <p className="mt-2 text-[14px] text-ink-2">Start with a number that feels right. You can change it anytime.</p>
                <div className="card mt-6 px-4 py-5"><CalorieDial value={calories} onChange={(v) => { setCalories(v); setGoals(goalsFromPreset(v, preset)); }} /></div>
                <div className="mt-4 flex items-center justify-between px-1">
                  <span className="text-[14px]">Help me estimate</span>
                  <Toggle label="Estimate" on={estimate} onChange={setEstimate} />
                </div>
                <AnimatePresence>
                  {estimate && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="card mt-3 space-y-3 px-4 py-4">
                        <div className="grid grid-cols-3 gap-2">
                          {([["age", "Age", "yrs"], ["height", "Height", "cm"], ["weight", "Weight", "kg"]] as const).map(([k, l, u]) => (
                            <label key={k} className="block"><span className="text-[11px] text-ink-3">{l}</span>
                              <span className="field mt-1 flex items-baseline px-3 py-2"><input inputMode="numeric" value={est[k]} onChange={(e) => setEst({ ...est, [k]: e.target.value.replace(/\D/g, "") })} className="num w-full bg-transparent text-[16px] outline-none" /><span className="text-[11px] text-ink-3">{u}</span></span>
                            </label>
                          ))}
                        </div>
                        <Segmented id="onb-act" size="sm" value={est.activity} onChange={(v) => setEst({ ...est, activity: v })} options={ACTIVITY} />
                        <Segmented id="onb-goal" size="sm" value={est.goal} onChange={(v) => setEst({ ...est, goal: v })} options={[{ value: "lose", label: "Lose a little" }, { value: "maintain", label: "Maintain" }, { value: "gain", label: "Build" }]} />
                        <Pressable onClick={runEstimate} className="w-full rounded-full bg-[rgb(43_35_32/0.06)] py-2.5 text-[13.5px] font-medium">Estimate my baseline</Pressable>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
            {step === 3 && (
              <div className="pt-2">
                <h2 className="font-display text-[38px] leading-[1.02]">How do you like<br /><span className="italic">to balance?</span></h2>
                <p className="mt-2 text-[14px] text-ink-2">Protein, carbs, fat and fiber goals — fine-tune later in settings.</p>
                <div className="mt-6"><PresetPicker calories={calories} current={preset} onPick={(g, p) => { haptic("tick"); setPreset(p); setGoals(g); }} /></div>
                <div className="card num mt-4 grid grid-cols-4 gap-2 px-4 py-3 text-center">
                  {([["Protein", goals.protein], ["Carbs", goals.carbs], ["Fat", goals.fat], ["Fiber", goals.fiber]] as const).map(([l, v]) => (
                    <div key={l}><div className="text-[11px] text-ink-3">{l}</div><div className="text-[18px] font-medium">{v}g</div></div>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between px-1">
                  <span className="text-[13.5px] text-ink-2">Explore with a few sample weeks</span>
                  <Toggle label="Sample data" on={sample} onChange={setSample} />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute inset-x-0 bottom-0 px-6" style={{ paddingBottom: "calc(var(--safe-bottom) + 26px)" }}>
        <Pressable onClick={step === 3 ? finish : next} disabled={step === 1 && !name.trim()} className="btn-ink h-[56px] w-full rounded-full text-[16px] font-medium disabled:opacity-40" data-testid="onb-next">
          {step === 0 ? "Begin" : step === 3 ? "Start tracking" : "Continue"}
        </Pressable>
      </div>
    </motion.div>
  );
}
