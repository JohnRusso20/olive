"use client";
import { AnimatePresence, motion } from "motion/react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { fx } from "@/lib/fx";
import { haptic } from "@/lib/haptics";
import { fmtKcal, sumEntries } from "@/lib/nutrients";
import { foodToCandidate } from "@/lib/search";
import { MEALS, type FoodCandidate, type MealKey } from "@/lib/types";
import { searchOnDevice, searchRemote } from "@/services/nutritionSearch";
import { useOlive } from "@/store/useOlive";
import { useUI, type SheetSpec } from "@/store/useUI";
import { FoodImage } from "../food/FoodImage";
import { Barcode, Close, Search, Sparkle } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Segmented } from "../ui/Segmented";
import { Sheet } from "../ui/Sheet";
import { FoodRow } from "./FoodRow";
import { recentMealCombos, type PastMeal } from "./pastMeals";

type Tab = "recent" | "favorites" | "meals";

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="mb-1 flex items-center justify-between"><div className="eyebrow">{title}</div>{right}</div>
      <ul>{children}</ul>
    </div>
  );
}

export function AddSheet({ id, depth, spec }: { id: string; depth: number; spec: Extract<SheetSpec, { type: "add" }> }) {
  const date = useUI((s) => s.date);
  const ui = useUI();
  const foods = useOlive((s) => s.foods);
  const days = useOlive((s) => s.days);
  const savedMeals = useOlive((s) => s.savedMeals);
  const logFood = useOlive((s) => s.logFood);
  const addMealItems = useOlive((s) => s.addMealItems);
  const removeEntry = useOlive((s) => s.removeEntry);
  const [meal, setMeal] = useState<MealKey>(spec.meal ?? "breakfast");
  const [tab, setTab] = useState<Tab>(spec.tab ?? "recent");
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [remote, setRemote] = useState<{ q: string; items: FoodCandidate[] }>({ q: "", items: [] });
  const inputRef = useRef<HTMLInputElement>(null);
  const mealLabel = MEALS.find((m) => m.key === meal)!.label;

  const foodList = useMemo(() => Object.values(foods), [foods]);
  const local = useMemo(() => searchOnDevice(dq, foodList), [dq, foodList]);
  const recents = useMemo(() => [...foodList].sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, 30).map(foodToCandidate), [foodList]);
  const favorites = useMemo(() => foodList.filter((f) => f.favorite).sort((a, b) => b.useCount - a.useCount).map(foodToCandidate), [foodList]);
  const pastMeals = useMemo(() => recentMealCombos(days, date), [days, date]);

  useEffect(() => {
    const query = dq.trim();
    if (query.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const items = await searchRemote(query, ctrl.signal);
      if (!ctrl.signal.aborted) setRemote({ q: query, items });
    }, 350);
    return () => { ctrl.abort(); clearTimeout(t); };
  }, [dq]);

  const openFood = (c: FoodCandidate) => ui.open({ type: "food", candidate: c, meal, date });
  const quick = (c: FoodCandidate, rect: DOMRect) => {
    const e = logFood(c, { date, meal });
    fx.emit("fly", { from: rect, foodName: e.name, category: e.category });
    ui.toast(`${e.name} → ${mealLabel}`, { label: "Undo", run: () => removeEntry(date, e.id) });
  };
  const pullMeal = (m: PastMeal, rect?: DOMRect) => {
    haptic("success");
    const added = addMealItems(m.items, date, meal);
    if (rect) fx.emit("fly", { from: rect, foodName: added[0]?.name ?? "", category: added[0]?.category });
    ui.close(id);
    ui.toast(`Pulled in · ${fmtKcal(sumEntries(added).calories)} kcal — tap items to tweak`, { label: "Undo", run: () => added.forEach((e) => removeEntry(date, e.id)) });
  };

  const searching = q.trim().length > 0;
  const remoteQuery = dq.trim().length >= 3 ? dq.trim() : "";
  const remoteLoading = !!remoteQuery && remote.q !== remoteQuery;
  const remoteItems = remoteQuery && remote.q === remoteQuery ? remote.items : [];
  const remoteFiltered = remoteItems.filter((r) => !local.library.some((l) => l.name.toLowerCase() === r.name.toLowerCase()));
  const nothing = searching && !local.library.length && !local.database.length && !remoteFiltered.length && !remoteLoading;

  return (
    <Sheet
      id={id}
      depth={depth}
      header={
        <div className="px-5 pb-3">
          <div className="flex items-center justify-between pb-3 pt-1">
            <div className="font-display text-[30px] leading-none">Add to {mealLabel.toLowerCase().replace("snacks & dessert", "snacks")}</div>
            <Pressable aria-label="Close" onClick={() => ui.close(id)} className="grid h-9 w-9 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Close size={18} /></Pressable>
          </div>
          <Segmented id={`addmeal-${id}`} size="sm" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m.key, label: m.short }))} />
          <div className="field mt-3 flex items-center gap-2 px-3.5">
            <Search size={18} className="shrink-0 text-ink-3" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search foods, brands, your history"
              className="h-12 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-3"
              enterKeyHint="search"
              data-testid="search-input"
            />
            {q && <button aria-label="Clear" onClick={() => setQ("")} className="grid h-6 w-6 place-items-center rounded-full bg-[rgb(43_35_32/0.1)] text-ink-2"><Close size={13} /></button>}
            <Pressable aria-label="Scan barcode" onClick={() => ui.open({ type: "camera", mode: "barcode", meal })} className="-mr-1.5 grid h-9 w-9 place-items-center rounded-full text-ink-2"><Barcode size={20} /></Pressable>
          </div>
        </div>
      }
    >
      <div className="scroll-y flex-1 px-5 pb-10">
        <AnimatePresence mode="wait" initial={false}>
          {searching ? (
            <motion.div key="search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {local.library.length > 0 && (
                <Section title="From your history">{local.library.map((c, i) => <FoodRow key={c.key} c={c} index={i} onOpen={() => openFood(c)} onQuickAdd={(r) => quick(c, r)} />)}</Section>
              )}
              {local.database.length > 0 && (
                <Section title="Olive pantry">{local.database.map((c, i) => <FoodRow key={c.key} c={c} index={i} onOpen={() => openFood(c)} onQuickAdd={(r) => quick(c, r)} />)}</Section>
              )}
              {(remoteLoading || remoteFiltered.length > 0) && (
                <Section title="More from USDA & Open Food Facts" right={remoteLoading ? <span className="breathe text-[11px] text-ink-3">Searching…</span> : null}>
                  {remoteFiltered.map((c, i) => <FoodRow key={c.key} c={c} index={i} onOpen={() => openFood(c)} onQuickAdd={(r) => quick(c, r)} />)}
                  {remoteLoading && !remoteFiltered.length && [0, 1, 2].map((i) => <li key={i} className="my-2 h-12 rounded-2xl bg-[rgb(43_35_32/0.04)] breathe" />)}
                </Section>
              )}
              <div className="mt-6 flex flex-col gap-2">
                {nothing && <p className="pb-1 text-center text-[13.5px] text-ink-3">No exact match for “{q}”.</p>}
                <Pressable onClick={() => { ui.close(id); ui.open({ type: "agent", prompt: `Log ${q} for ${mealLabel.toLowerCase()}` }); }} className="card flex items-center gap-3 px-4 py-3 text-left">
                  <span className="grid h-9 w-9 place-items-center rounded-full text-white" style={{ background: "radial-gradient(circle at 35% 30%, #f9d7c4, #e2848b 70%)" }}><Sparkle size={16} /></span>
                  <span className="flex-1"><span className="block text-[14.5px] font-medium">Ask Olive to log “{q}”</span><span className="text-[12.5px] text-ink-3">She’ll find or estimate it for you</span></span>
                </Pressable>
                <button onClick={() => ui.open({ type: "manual", meal, date, name: q })} className="py-2 text-[13px] font-medium text-ink-2">Create “{q}” manually</button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="browse" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Segmented id={`addtab-${id}`} size="sm" value={tab} onChange={setTab} className="mt-1" options={[{ value: "recent", label: "Recent" }, { value: "favorites", label: "Favorites" }, { value: "meals", label: "Meals" }]} />
              {tab === "recent" && (
                recents.length ? <Section title="Recently eaten">{recents.map((c, i) => <FoodRow key={c.key} c={c} index={i} onOpen={() => openFood(c)} onQuickAdd={(r) => quick(c, r)} />)}</Section>
                  : <Empty text="Everything you log is saved here automatically, so your regulars are always one tap away." />
              )}
              {tab === "favorites" && (
                favorites.length ? <Section title="Favorites">{favorites.map((c, i) => <FoodRow key={c.key} c={c} index={i} onOpen={() => openFood(c)} onQuickAdd={(r) => quick(c, r)} />)}</Section>
                  : <Empty text="Tap the heart on any food to keep it here." />
              )}
              {tab === "meals" && (
                <>
                  {Object.values(savedMeals).length > 0 && (
                    <div className="mt-5"><div className="eyebrow mb-2">Saved meals</div>
                      <div className="flex flex-col gap-2">{Object.values(savedMeals).map((m) => <MealCardRow key={m.id} m={{ key: m.id, title: m.name, subtitle: `${m.items.length} items`, meal: m.meal ?? meal, items: m.items }} onPick={pullMeal} />)}</div>
                    </div>
                  )}
                  {pastMeals.length ? (
                    <div className="mt-5"><div className="eyebrow mb-2">From your days</div>
                      <div className="flex flex-col gap-2">{pastMeals.map((m) => <MealCardRow key={m.key} m={m} onPick={pullMeal} />)}</div>
                    </div>
                  ) : !Object.values(savedMeals).length && <Empty text="Meals you’ve logged on other days show up here — pull one in, then tweak it." />}
                </>
              )}
              <button onClick={() => ui.open({ type: "manual", meal, date })} className="mt-6 w-full py-2 text-[13px] font-medium text-ink-2">Create a custom food</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mx-auto mt-10 max-w-[260px] text-center text-[13.5px] leading-relaxed text-ink-3">{text}</p>;
}

function MealCardRow({ m, onPick }: { m: PastMeal; onPick(m: PastMeal, rect?: DOMRect): void }) {
  const kcal = m.items.reduce((a, i) => a + i.nutrients.calories * i.quantity, 0);
  return (
    <Pressable squish={0.98} onClick={(e) => onPick(m, (e.currentTarget as HTMLElement).getBoundingClientRect())} className="card flex items-center gap-3 px-3 py-2.5 text-left" data-testid="past-meal">
      <span className="flex shrink-0 -space-x-3">
        {m.items.slice(0, 3).map((i, k) => (
          <span key={k} className="h-11 w-11 overflow-hidden rounded-[14px] ring-2 ring-[#fffaf6]"><FoodImage name={i.name} category={i.category} className="h-full w-full" noGenerate /></span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-medium">{m.title}</span>
        <span className="num block truncate text-[12px] text-ink-3">{m.subtitle} · {fmtKcal(kcal)} kcal</span>
      </span>
      <span className="shrink-0 rounded-full bg-[rgb(43_35_32/0.05)] px-3 py-1.5 text-[12px] font-medium">Add</span>
    </Pressable>
  );
}
