"use client";
import { useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import { safeStorage } from "@/lib/safeStorage";
import { MEALS } from "@/lib/types";
import { CODE_KEY } from "@/services/api";
import { useFeatures } from "@/services/features";
import { downloadIcs, requestNotifications } from "@/services/reminders";
import { seedSampleDays } from "@/services/sample";
import { pickData, useOlive } from "@/store/useOlive";
import { useUI } from "@/store/useUI";
import { Bell, Download } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Sheet, SheetTitle } from "../ui/Sheet";
import { Toggle } from "../ui/Toggle";
import { CalorieDial, MacroGoals, PresetPicker } from "./GoalsEditor";

function Group({ title, children, note }: { title: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="eyebrow mb-2 px-1">{title}</div>
      <div className="card px-4 py-3">{children}</div>
      {note && <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">{note}</p>}
    </section>
  );
}

function Status({ on, label, detail }: { on: boolean; label: string; detail: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-[14.5px]">{label}</span>
      <span className="flex items-center gap-2 text-[12.5px] text-ink-3">
        {detail}
        <span className="h-2 w-2 rounded-full" style={{ background: on ? "var(--c-fiber)" : "var(--ink-4)", boxShadow: on ? "0 0 8px var(--c-fiber)" : "none" }} />
      </span>
    </div>
  );
}

export function SettingsSheet({ id, depth }: { id: string; depth: number }) {
  const s = useOlive();
  const f = useFeatures();
  const toast = useUI((u) => u.toast);
  const closeAll = useUI((u) => u.closeAll);
  const fileRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState(() => (typeof window !== "undefined" ? safeStorage().getItem(CODE_KEY) ?? "" : ""));
  const [confirmReset, setConfirmReset] = useState(false);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(pickData(useOlive.getState()), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `olive-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const importData = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (!data.goals || !data.days) throw new Error();
      s.importData(data);
      toast("Imported your data");
    } catch { toast("That file doesn’t look like an Olive export"); }
  };

  const enableReminders = async (on: boolean) => {
    if (on && !(await requestNotifications())) {
      toast("Notifications are blocked. Try “Add to calendar” instead");
      s.setReminders({ enabled: false });
      return;
    }
    s.setReminders({ enabled: on });
    if (on) toast("Reminders on while Olive is open");
  };

  return (
    <Sheet id={id} depth={depth} header={<SheetTitle title="Settings" subtitle="Olive" />}>
      <div className="scroll-y flex-1 px-5 pb-16">
        <Group title="You">
          <label className="flex items-center justify-between py-1.5">
            <span className="text-[14.5px]">Name</span>
            <input value={s.profile.name} onChange={(e) => s.setName(e.target.value)} placeholder="Your name" className="field w-[180px] px-3 py-2 text-right text-[15px]" />
          </label>
        </Group>

        <Group title="Daily baseline">
          <div className="py-2"><CalorieDial value={s.goals.calories} onChange={(v) => s.setGoals({ calories: v })} /></div>
          <div className="mt-3"><PresetPicker calories={s.goals.calories} onPick={(g) => { haptic("success"); s.setGoals(g); }} /></div>
          <div className="mt-3"><MacroGoals goals={s.goals} onChange={s.setGoals} /></div>
        </Group>

        <Group
          title="Reminders"
          note="Browsers only deliver notifications while Olive is open or installed to your home screen. For reminders that always arrive, add them to your calendar."
        >
          <div className="flex items-center justify-between py-2">
            <span className="flex items-center gap-2 text-[14.5px]"><Bell size={18} /> Gentle meal reminders</span>
            <Toggle label="Meal reminders" on={s.reminders.enabled} onChange={enableReminders} />
          </div>
          <div className="divide-y divide-[var(--line)]">
            {MEALS.map((m) => (
              <div key={m.key} className="flex items-center justify-between py-2.5">
                <span className="text-[14px]">{m.label}</span>
                <span className="flex items-center gap-2.5">
                  <input type="time" value={s.reminders.times[m.key]} onChange={(e) => s.setReminders({ times: { ...s.reminders.times, [m.key]: e.target.value } })} className="field num px-2.5 py-1.5 text-[14px]" />
                  <Toggle label={`${m.label} reminder`} on={s.reminders.active[m.key]} onChange={(v) => s.setReminders({ active: { ...s.reminders.active, [m.key]: v } })} />
                </span>
              </div>
            ))}
          </div>
          <Pressable onClick={() => downloadIcs(s.reminders)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[rgb(43_35_32/0.05)] py-2.5 text-[13.5px] font-medium" data-testid="ics">
            <Download size={16} /> Add to calendar (.ics)
          </Pressable>
        </Group>

        <Group title="Olive’s intelligence" note={!f.agent || !f.images ? "Set ANTHROPIC_API_KEY (agent + photo recognition) and GEMINI_API_KEY or OPENAI_API_KEY (studio food images) on the server. Everything else works on-device." : undefined}>
          <Status on={f.agent} label="Conversational agent" detail={f.agent ? "Claude" : "On-device"} />
          <Status on={f.vision} label="Photo recognition" detail={f.vision ? "Claude vision" : "Describe instead"} />
          <Status on={f.images && !f.imageError} label="Studio food images" detail={!f.images ? "Placeholders" : f.imageError ? "Not working" : f.imageProvider === "gemini+openai" ? "Gemini, OpenAI backup" : f.imageProvider === "gemini" ? "Gemini" : "OpenAI"} />
          {f.imageError && <p className="pb-2 text-[12px] leading-snug break-words text-ink-3" data-testid="image-error">{f.imageError}</p>}
          <Status on label="Nutrition database" detail="Pantry · USDA · Open Food Facts" />
          {f.requiresCode && (
            <label className="mt-2 flex items-center justify-between py-1.5">
              <span className="text-[14.5px]">Access code</span>
              <input value={code} onChange={(e) => { setCode(e.target.value); safeStorage().setItem(CODE_KEY, e.target.value); }} type="password" className="field w-[160px] px-3 py-2 text-[15px]" />
            </label>
          )}
        </Group>

        <Group title="Your data" note="Everything stays on this device. Export a backup any time.">
          <div className="grid grid-cols-2 gap-2 py-1">
            <Pressable onClick={exportData} className="rounded-full bg-[rgb(43_35_32/0.05)] py-2.5 text-[13.5px] font-medium">Export</Pressable>
            <Pressable onClick={() => fileRef.current?.click()} className="rounded-full bg-[rgb(43_35_32/0.05)] py-2.5 text-[13.5px] font-medium">Import</Pressable>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) importData(file); }} />
            <Pressable onClick={() => { seedSampleDays(); toast("Added a few weeks of sample days"); }} className="col-span-2 rounded-full bg-[rgb(43_35_32/0.05)] py-2.5 text-[13.5px] font-medium" data-testid="seed">Fill past weeks with sample days</Pressable>
            <Pressable
              onClick={() => { if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 3000); return; } closeAll(); s.resetAll(); }}
              className="col-span-2 rounded-full py-2.5 text-[13.5px] font-medium text-coral"
              style={{ background: confirmReset ? "rgb(231 118 106 / 0.15)" : "transparent" }}
            >
              {confirmReset ? "Tap again to erase everything" : "Reset Olive"}
            </Pressable>
          </div>
        </Group>
        <p className="mt-8 text-center font-display text-[18px] italic text-ink-3">made with care · Olive</p>
        <p className="mt-1 text-center text-[11.5px] text-ink-4" data-testid="build">Version {f.build ?? "local"}</p>
      </div>
    </Sheet>
  );
}
