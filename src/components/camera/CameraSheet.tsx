"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { mealForTime } from "@/lib/dates";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { parseFoods } from "@/lib/nlp";
import { servingText, calText } from "@/lib/nutrients";
import { MEALS, type FoodCandidate, type MealKey } from "@/lib/types";
import { lookupBarcode, startScanner } from "@/services/barcode";
import { useFeatures } from "@/services/features";
import { prefetchImages } from "@/services/foodImages";
import { savePhoto } from "@/services/photos";
import { analyzePhoto } from "@/services/vision";
import { useOlive } from "@/store/useOlive";
import { useUI, type SheetSpec } from "@/store/useUI";
import { FoodImage } from "../food/FoodImage";
import { Check, Close, Image as ImageIcon, Minus, Plus } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Segmented } from "../ui/Segmented";
import { Sheet } from "../ui/Sheet";
import { ScanOverlay } from "./ScanOverlay";
import { useCamera } from "./useCamera";

type Mode = "photo" | "barcode";
type Phase = "live" | "analyzing" | "results" | "describe";
interface Item { c: FoodCandidate; qty: number; on: boolean }

export function CameraSheet({ id, depth, spec }: { id: string; depth: number; spec: Extract<SheetSpec, { type: "camera" }> }) {
  const [mode, setMode] = useState<Mode>(spec.mode);
  const [phase, setPhase] = useState<Phase>("live");
  const [shot, setShot] = useState<{ url: string; blob: Blob; photoId?: string } | null>(null);
  const [title, setTitle] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [meal, setMeal] = useState<MealKey>(spec.meal ?? mealForTime());
  const [flash, setFlash] = useState(0);
  const [describe, setDescribe] = useState("");
  const [bc, setBc] = useState<{ state: "scan" | "found" | "looking" | "missing"; code?: string }>({ state: "scan" });
  const [manualCode, setManualCode] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { videoRef, state: camState, capture, ensure } = useCamera(phase === "live" && depth === 0);
  const vision = useFeatures((s) => s.vision);
  const ui = useUI();
  const date = useUI((s) => s.date);
  const logFood = useOlive((s) => s.logFood);
  const removeEntry = useOlive((s) => s.removeEntry);
  const cta = useRef<HTMLButtonElement>(null);

  // Switching modes must never leave the preview black.
  useEffect(() => { if (camState === "live") { const t = setTimeout(ensure, 60); return () => clearTimeout(t); } }, [mode, camState]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- barcode ---------- */
  const handleCode = async (code: string) => {
    haptic("success");
    setBc({ state: "found", code });
    await new Promise((r) => setTimeout(r, 420));
    setBc({ state: "looking", code });
    try {
      const product = await lookupBarcode(code);
      if (!product) { setBc({ state: "missing", code }); return; }
      setBc({ state: "scan" });
      ui.open({ type: "food", candidate: product, meal, date });
    } catch { setBc({ state: "missing", code }); }
  };

  useEffect(() => {
    if (mode !== "barcode" || camState !== "live" || bc.state !== "scan" || depth !== 0 || !videoRef.current) return;
    let stop: (() => void) | undefined;
    startScanner(videoRef.current, handleCode).then((s) => (stop = s));
    return () => stop?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, camState, bc.state, depth]);

  /* ---------- photo ---------- */
  const process = async (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    setShot({ url, blob });
    const photoId = await savePhoto(blob);
    setShot({ url, blob, photoId });
    if (!vision) { setPhase("describe"); return; }
    setPhase("analyzing");
    try {
      const res = await analyzePhoto(blob);
      setTitle(res.title);
      setItems(res.items.map((c) => ({ c, qty: 1, on: true })));
      prefetchImages(res.items);
      haptic("success");
      setPhase("results");
    } catch {
      setPhase("describe");
    }
  };

  const shoot = async () => {
    haptic("soft");
    setFlash((f) => f + 1);
    const blob = await capture();
    if (blob) process(blob);
  };

  const runDescribe = () => {
    const parsed = parseFoods(describe);
    setTitle(describe);
    setItems(parsed.map((p) => ({ c: p.food, qty: p.quantity, on: true })));
    setPhase("results");
  };

  const included = items.filter((i) => i.on);
  const totalKcal = included.reduce((a, i) => a + i.c.nutrients.calories * i.qty, 0);
  const mealLabel = MEALS.find((m) => m.key === meal)!.label;

  const addAll = () => {
    if (!included.length) return;
    haptic("success");
    const added = included.map((i) => logFood(i.c, { date, meal, quantity: i.qty, photoId: shot?.photoId }));
    if (cta.current) fx.emit("fly", { from: cta.current.getBoundingClientRect(), foodName: added[0].name, category: added[0].category });
    ui.closeAll();
    ui.toast(`${included.length} item${included.length > 1 ? "s" : ""} → ${mealLabel}`, { label: "Undo", run: () => added.forEach((e) => removeEntry(date, e.id)) });
  };

  const retake = () => { setShot(null); setItems([]); setTitle(""); setPhase("live"); };

  return (
    <Sheet id={id} depth={depth} detent="full" tone="dark" className="!rounded-none">
      <div className="absolute inset-0 -top-6 overflow-hidden bg-black">
        {/* viewfinder / captured photo */}
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ opacity: phase === "live" && camState === "live" ? 1 : 0 }} />
        {camState !== "live" && phase === "live" && (
          <div className="absolute inset-0 grid place-items-center px-10 text-center" style={{ background: "radial-gradient(80% 60% at 50% 40%, #3a2a26, #120c0b)" }}>
            <div>
              <div className="font-display text-[30px] text-white/90">{camState === "starting" ? "Warming up the camera…" : "Camera unavailable"}</div>
              <p className="mt-2 text-[13.5px] text-white/55">{camState === "denied" ? "Allow camera access in your browser settings, or choose a photo." : camState === "unsupported" ? "Choose a photo from your library instead." : ""}</p>
            </div>
          </div>
        )}
        <AnimatePresence>
          {shot && (
            <motion.img key="shot" src={shot.url} alt="Your meal" className="absolute inset-0 h-full w-full object-cover"
              initial={{ scale: 1.08, opacity: 0 }} animate={{ scale: phase === "results" || phase === "describe" ? 1.02 : 1, opacity: 1, y: phase === "results" || phase === "describe" ? -120 : 0 }} exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 26 }} />
          )}
        </AnimatePresence>
        {(phase === "analyzing" || phase === "results") && <ScanOverlay done={phase === "results"} />}
        <AnimatePresence>
          {flash > 0 && <motion.div key={flash} className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />}
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/50 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/60 to-transparent" />

        {/* barcode reticle */}
        {mode === "barcode" && phase === "live" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <motion.div className="relative h-[170px] w-[270px]" animate={{ scale: bc.state === "found" ? [1, 0.92, 1.04, 1] : [1, 1.02, 1] }} transition={bc.state === "found" ? { duration: 0.45 } : { duration: 2.4, repeat: Infinity }}>
              <svg viewBox="0 0 270 170" className="absolute inset-0 h-full w-full" fill="none" strokeWidth="4" strokeLinecap="round" stroke={bc.state === "scan" ? "#fff" : "#a9d7a0"}>
                <path d="M2 40V22A20 20 0 0 1 22 2h18M230 2h18a20 20 0 0 1 20 20v18M268 130v18a20 20 0 0 1-20 20h-18M40 168H22A20 20 0 0 1 2 148v-18" />
              </svg>
              {bc.state === "scan" && (
                <motion.div className="absolute inset-x-6 h-[2px] rounded-full bg-[var(--rose)] shadow-[0_0_16px_4px_rgb(226_140_140/0.7)]" animate={{ top: ["18%", "82%", "18%"] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }} />
              )}
            </motion.div>
            <div className="absolute mt-[260px] text-[13.5px] text-white/80">
              {bc.state === "scan" ? "Center the barcode" : bc.state === "found" ? "Got it" : bc.state === "looking" ? "Looking it up…" : ""}
            </div>
          </div>
        )}
      </div>

      {/* top bar */}
      <div className="relative z-10 flex items-center justify-between px-4" style={{ paddingTop: "calc(var(--safe-top) + 6px)" }}>
        <Pressable aria-label="Close camera" onClick={() => ui.close(id)} className="glass-dark grid h-10 w-10 place-items-center rounded-full"><Close size={19} /></Pressable>
        {phase === "live" && (
          <Segmented id={`cam-${id}`} tone="dark" size="sm" value={mode} onChange={(m) => { setMode(m); setBc({ state: "scan" }); }} className="glass-dark w-[200px]" options={[{ value: "photo", label: "Photo" }, { value: "barcode", label: "Barcode" }]} />
        )}
        <div className="w-10" />
      </div>

      {phase === "analyzing" && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-dark absolute left-1/2 z-10 -translate-x-1/2 rounded-full px-5 py-2.5 text-[14px]" style={{ bottom: "calc(var(--safe-bottom) + 40px)" }}>
          <span className="breathe">Olive is looking…</span>
        </motion.div>
      )}

      {/* live controls */}
      {phase === "live" && (
        <div className="absolute inset-x-0 z-10 px-6" style={{ bottom: "calc(var(--safe-bottom) + 28px)" }}>
          {mode === "photo" ? (
            <div className="flex items-center justify-between">
              <Pressable aria-label="Choose from library" onClick={() => fileRef.current?.click()} className="glass-dark grid h-12 w-12 place-items-center rounded-full"><ImageIcon size={21} /></Pressable>
              <motion.button aria-label="Take photo" whileTap={{ scale: 0.86 }} transition={{ type: "spring", stiffness: 600, damping: 18 }} onClick={shoot} disabled={camState !== "live"} className="grid h-[78px] w-[78px] place-items-center rounded-full border-[4px] border-white/90 disabled:opacity-40" data-testid="shutter">
                <span className="h-[62px] w-[62px] rounded-full bg-white shadow-[inset_0_-4px_8px_rgb(0_0_0/0.12)]" />
              </motion.button>
              <div className="w-12" />
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (/^\d{6,14}$/.test(manualCode)) handleCode(manualCode); }} className="glass-dark mx-auto flex max-w-[320px] items-center gap-2 rounded-full p-1.5 pl-4">
              <input value={manualCode} onChange={(e) => setManualCode(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Or type the barcode number" className="min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-white/45" data-testid="barcode-input" />
              <button className="rounded-full bg-white px-4 py-2 text-[13px] font-medium text-ink">Find</button>
            </form>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden data-testid="photo-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) process(f); e.target.value = ""; }} />
        </div>
      )}

      {/* barcode not found */}
      <AnimatePresence>
        {bc.state === "missing" && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="absolute inset-x-4 z-20 rounded-[28px] bg-[#fffaf6] p-5 text-ink" style={{ bottom: "calc(var(--safe-bottom) + 100px)" }}>
            <div className="font-display text-[24px]">We couldn’t find that one</div>
            <p className="mt-1 text-[13.5px] text-ink-2">Barcode {bc.code} isn’t in Open Food Facts yet.</p>
            <div className="mt-4 flex gap-2">
              <Pressable onClick={() => setBc({ state: "scan" })} className="flex-1 rounded-full bg-[rgb(43_35_32/0.06)] py-3 text-[14px] font-medium">Scan again</Pressable>
              <Pressable onClick={() => ui.open({ type: "manual", meal, date })} className="btn-ink flex-1 rounded-full py-3 text-[14px] font-medium">Add manually</Pressable>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* results / describe panel */}
      <AnimatePresence>
        {(phase === "results" || phase === "describe") && (
          <motion.div
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="absolute inset-x-0 bottom-0 z-20 flex max-h-[68%] flex-col rounded-t-[32px] text-ink"
            style={{ background: "linear-gradient(180deg, rgb(255 251 248 / 0.96), rgb(250 244 239 / 0.98))", backdropFilter: "blur(24px)" }}
            data-testid="photo-results"
          >
            <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
              <div className="min-w-0">
                <div className="eyebrow">{phase === "describe" ? "Tell Olive" : "Olive spotted"}</div>
                <div className="font-display mt-1 truncate text-[28px] leading-none">{phase === "describe" ? "What’s on the plate?" : title || "Your meal"}</div>
              </div>
              <button onClick={retake} className="shrink-0 rounded-full bg-[rgb(43_35_32/0.06)] px-3 py-1.5 text-[12.5px] font-medium">Retake</button>
            </div>

            {phase === "describe" ? (
              <div className="px-5 pb-6">
                <p className="mb-3 text-[13px] text-ink-3">{vision ? "I couldn’t read this photo. Describe it and I’ll match it." : "Photo recognition needs an AI key. Describe it and I’ll match it. Your photo stays attached."}</p>
                <form onSubmit={(e) => { e.preventDefault(); runDescribe(); }} className="field flex items-center gap-2 p-1.5 pl-4">
                  <input autoFocus value={describe} onChange={(e) => setDescribe(e.target.value)} placeholder="Salmon, rice and asparagus" className="min-w-0 flex-1 bg-transparent py-2 text-[16px] outline-none" data-testid="describe-input" />
                  <button className="btn-ink rounded-full px-4 py-2 text-[13.5px] font-medium">Match</button>
                </form>
              </div>
            ) : (
              <>
                <ul className="scroll-y min-h-0 flex-1 px-5">
                  {items.length === 0 && <li className="py-6 text-center text-[13.5px] text-ink-3">Nothing matched. Try another photo or describe it.</li>}
                  {items.map((it, i) => (
                    <motion.li key={it.c.key} initial={{ opacity: 0, x: -12 }} animate={{ opacity: it.on ? 1 : 0.45, x: 0 }} transition={{ delay: i * 0.07, type: "spring", stiffness: 380, damping: 30 }} className="flex items-center gap-3 py-2">
                      <button onClick={() => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} className="relative shrink-0" aria-label={it.on ? "Exclude" : "Include"}>
                        <FoodImage name={it.c.name} category={it.c.category} className="h-12 w-12 rounded-[16px]" />
                        <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full text-white ring-2 ring-[#fffaf6]" style={{ background: it.on ? "var(--c-fiber)" : "var(--ink-4)" }}><Check size={11} strokeWidth={3} /></span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-medium">{it.c.name}</div>
                        <div className="num truncate text-[12.5px] text-ink-3">{servingText(it.c.serving.label, it.qty)} · {calText(it.c.nutrients.calories * it.qty)}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Pressable aria-label="Less" onClick={() => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, qty: Math.max(0.5, x.qty - 0.5) } : x)))} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Minus size={15} /></Pressable>
                        <Pressable aria-label="More" onClick={() => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, qty: x.qty + 0.5 } : x)))} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Plus size={15} /></Pressable>
                      </div>
                    </motion.li>
                  ))}
                </ul>
                <div className="px-5 pt-3" style={{ paddingBottom: "calc(var(--safe-bottom) + 18px)" }}>
                  <Segmented id={`cammeal-${id}`} size="sm" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: m.short }))} />
                  <Pressable ref={cta} disabled={!included.length} onClick={addAll} className="btn-ink mt-3 h-[54px] w-full rounded-full text-[15.5px] font-medium disabled:opacity-40" data-testid="photo-add">
                    Add to {mealLabel} · {calText(totalKcal)}
                  </Pressable>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}
