"use client";
import { create } from "zustand";
import { todayKey } from "@/lib/dates";
import type { Entry, FoodCandidate, MealKey } from "@/lib/types";
import { uid } from "@/lib/id";

export type SheetSpec =
  | { type: "add"; meal?: MealKey; tab?: "recent" | "favorites" | "meals" }
  | { type: "food"; candidate: FoodCandidate; meal: MealKey; date: string; entry?: Entry; photoId?: string }
  | { type: "manual"; meal: MealKey; date: string; name?: string }
  | { type: "camera"; mode: "photo" | "barcode"; meal?: MealKey }
  | { type: "agent"; prompt?: string }
  | { type: "calendar" }
  | { type: "settings" }
  | { type: "nutrition" };

export interface Toast { id: string; text: string; action?: { label: string; run: () => void } }

interface UIState {
  date: string;
  direction: number; // -1 back, 1 forward, for pager animation
  sheets: (SheetSpec & { id: string })[];
  toasts: Toast[];
  orbMode: "left" | "eaten";
  setDate(d: string): void;
  open(s: SheetSpec): void;
  close(id?: string): void;
  closeAll(): void;
  replaceTop(s: SheetSpec): void;
  toast(text: string, action?: Toast["action"]): void;
  dismissToast(id: string): void;
  toggleOrbMode(): void;
}

export const useUI = create<UIState>()((set, get) => ({
  date: todayKey(),
  direction: 0,
  sheets: [],
  toasts: [],
  orbMode: "left",
  setDate: (d) => set((s) => ({ date: d, direction: d > s.date ? 1 : d < s.date ? -1 : 0 })),
  open: (sheet) => set((s) => ({ sheets: [...s.sheets, { ...sheet, id: uid("s_") }] })),
  close: (id) => set((s) => ({ sheets: id ? s.sheets.filter((x) => x.id !== id) : s.sheets.slice(0, -1) })),
  closeAll: () => set({ sheets: [] }),
  replaceTop: (sheet) => set((s) => ({ sheets: [...s.sheets.slice(0, -1), { ...sheet, id: uid("s_") }] })),
  toast: (text, action) => {
    const t = { id: uid("t_"), text, action };
    set((s) => ({ toasts: [...s.toasts.slice(-1), t] }));
    setTimeout(() => get().dismissToast(t.id), action ? 5000 : 2800);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  toggleOrbMode: () => set((s) => ({ orbMode: s.orbMode === "left" ? "eaten" : "left" })),
}));
