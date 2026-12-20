"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { safeStorage } from "@/lib/safeStorage";
import { foodKey, uid } from "@/lib/id";
import { inferCategory } from "@/lib/search";
import type {
  ChatMessage, Entry, Food, FoodCandidate, Goals, MealItem, MealKey, Profile, ReminderSettings, SavedMeal,
} from "@/lib/types";

export interface OliveState {
  profile: Profile;
  goals: Goals;
  reminders: ReminderSettings;
  foods: Record<string, Food>;
  days: Record<string, Entry[]>;
  savedMeals: Record<string, SavedMeal>;
  chats: Record<string, ChatMessage[]>;

  completeOnboarding(name: string, goals: Goals): void;
  setName(name: string): void;
  setGoals(g: Partial<Goals>): void;
  setReminders(r: Partial<ReminderSettings>): void;

  /** Log a food on a day. Auto-saves it to the library. Returns the entry. */
  logFood(c: FoodCandidate, opts: { date: string; meal: MealKey; quantity?: number; photoId?: string }): Entry;
  updateEntry(date: string, id: string, patch: Partial<Omit<Entry, "id">>): void;
  removeEntry(date: string, id: string): Entry | undefined;
  restoreEntries(entries: Entry[]): void;
  moveEntry(fromDate: string, id: string, toMeal: MealKey): void;
  copyMeal(fromDate: string, fromMeal: MealKey, toDate: string, toMeal: MealKey): Entry[];
  addMealItems(items: MealItem[], date: string, meal: MealKey): Entry[];

  saveMeal(name: string, items: MealItem[], meal?: MealKey): SavedMeal;
  deleteSavedMeal(id: string): void;
  updateFood(id: string, patch: Partial<Food>): void;
  toggleFavorite(id: string): void;
  deleteFood(id: string): void;

  addChat(date: string, m: ChatMessage): void;
  patchChat(date: string, id: string, patch: Partial<ChatMessage>): void;
  clearChat(date: string): void;

  importData(data: Partial<OliveState>): void;
  resetAll(): void;
}

const DEFAULT_GOALS: Goals = { calories: 1800, protein: 120, carbs: 180, fat: 60, fiber: 25 };

const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  times: { breakfast: "09:00", lunch: "13:00", dinner: "19:30", snack: "16:00" },
  active: { breakfast: true, lunch: true, dinner: true, snack: false },
};

const initial = () => ({
  profile: { name: "", onboarded: false, createdAt: Date.now() } as Profile,
  goals: DEFAULT_GOALS,
  reminders: DEFAULT_REMINDERS,
  foods: {} as Record<string, Food>,
  days: {} as Record<string, Entry[]>,
  savedMeals: {} as Record<string, SavedMeal>,
  chats: {} as Record<string, ChatMessage[]>,
});

/** Find-or-create library food for a candidate; bumps usage. */
function upsertFood(foods: Record<string, Food>, c: FoodCandidate): [Record<string, Food>, Food] {
  const now = Date.now();
  const existing =
    (c.foodId && foods[c.foodId]) ||
    Object.values(foods).find((f) => foodKey(f.name, f.brand) === foodKey(c.name, c.brand));
  if (existing) {
    const f: Food = {
      ...existing,
      // keep latest nutrition if user edited it in this log
      serving: c.serving ?? existing.serving,
      nutrients: c.nutrients ?? existing.nutrients,
      lastUsedAt: now,
      useCount: existing.useCount + 1,
    };
    return [{ ...foods, [f.id]: f }, f];
  }
  const f: Food = {
    id: uid("f_"),
    name: c.name,
    brand: c.brand,
    serving: c.serving,
    nutrients: c.nutrients,
    source: c.source,
    category: c.category ?? inferCategory(c.name),
    barcode: c.barcode,
    createdAt: now,
    lastUsedAt: now,
    useCount: 1,
  };
  return [{ ...foods, [f.id]: f }, f];
}

const itemToCandidate = (i: MealItem): FoodCandidate => ({
  key: i.foodId, name: i.name, brand: i.brand, serving: i.serving, nutrients: i.nutrients,
  source: "manual", category: i.category, foodId: i.foodId,
});

export const useOlive = create<OliveState>()(
  persist(
    (set, get) => ({
      ...initial(),

      completeOnboarding: (name, goals) =>
        set((s) => ({ profile: { ...s.profile, name, onboarded: true }, goals })),
      setName: (name) => set((s) => ({ profile: { ...s.profile, name } })),
      setGoals: (g) => set((s) => ({ goals: { ...s.goals, ...g } })),
      setReminders: (r) => set((s) => ({ reminders: { ...s.reminders, ...r } })),

      logFood: (c, { date, meal, quantity = 1, photoId }) => {
        const [foods, food] = upsertFood(get().foods, c);
        const entry: Entry = {
          id: uid("e_"), date, meal, foodId: food.id, name: food.name, brand: food.brand,
          serving: c.serving, nutrients: c.nutrients, quantity, category: food.category, photoId,
          createdAt: Date.now(),
        };
        set((s) => ({ foods, days: { ...s.days, [date]: [...(s.days[date] ?? []), entry] } }));
        return entry;
      },

      updateEntry: (date, id, patch) =>
        set((s) => {
          const list = s.days[date] ?? [];
          const moved = patch.date && patch.date !== date;
          const updated = list.map((e) => (e.id === id ? { ...e, ...patch } : e));
          if (!moved) return { days: { ...s.days, [date]: updated } };
          const e = updated.find((x) => x.id === id)!;
          return {
            days: { ...s.days, [date]: updated.filter((x) => x.id !== id), [e.date]: [...(s.days[e.date] ?? []), e] },
          };
        }),

      removeEntry: (date, id) => {
        const e = (get().days[date] ?? []).find((x) => x.id === id);
        set((s) => ({ days: { ...s.days, [date]: (s.days[date] ?? []).filter((x) => x.id !== id) } }));
        return e;
      },

      restoreEntries: (entries) =>
        set((s) => {
          const days = { ...s.days };
          for (const e of entries) days[e.date] = [...(days[e.date] ?? []).filter((x) => x.id !== e.id), e];
          return { days };
        }),

      moveEntry: (date, id, toMeal) => get().updateEntry(date, id, { meal: toMeal }),

      copyMeal: (fromDate, fromMeal, toDate, toMeal) => {
        const src = (get().days[fromDate] ?? []).filter((e) => e.meal === fromMeal);
        return get().addMealItems(
          src.map((e) => ({ foodId: e.foodId, name: e.name, brand: e.brand, serving: e.serving, nutrients: e.nutrients, quantity: e.quantity, category: e.category })),
          toDate, toMeal,
        );
      },

      addMealItems: (items, date, meal) => items.map((i) => get().logFood(itemToCandidate(i), { date, meal, quantity: i.quantity })),

      saveMeal: (name, items, meal) => {
        const m: SavedMeal = { id: uid("m_"), name, meal, items, createdAt: Date.now(), lastUsedAt: Date.now(), useCount: 0 };
        set((s) => ({ savedMeals: { ...s.savedMeals, [m.id]: m } }));
        return m;
      },
      deleteSavedMeal: (id) => set((s) => { const sm = { ...s.savedMeals }; delete sm[id]; return { savedMeals: sm }; }),

      updateFood: (id, patch) => set((s) => (s.foods[id] ? { foods: { ...s.foods, [id]: { ...s.foods[id], ...patch } } } : {})),
      toggleFavorite: (id) => set((s) => (s.foods[id] ? { foods: { ...s.foods, [id]: { ...s.foods[id], favorite: !s.foods[id].favorite } } } : {})),
      deleteFood: (id) => set((s) => { const f = { ...s.foods }; delete f[id]; return { foods: f }; }),

      addChat: (date, m) => set((s) => ({ chats: { ...s.chats, [date]: [...(s.chats[date] ?? []), m] } })),
      patchChat: (date, id, patch) =>
        set((s) => ({ chats: { ...s.chats, [date]: (s.chats[date] ?? []).map((m) => (m.id === id ? { ...m, ...patch } : m)) } })),
      clearChat: (date) => set((s) => { const c = { ...s.chats }; delete c[date]; return { chats: c }; }),

      importData: (data) => set(() => ({ ...initial(), ...pickData(data) })),
      resetAll: () => set(() => initial()),
    }),
    {
      name: "olive-v1",
      version: 1,
      storage: createJSONStorage(safeStorage),
      partialize: (s) => pickData(s),
    },
  ),
);

export function pickData(s: Partial<OliveState>) {
  const { profile, goals, reminders, foods, days, savedMeals, chats } = s;
  return Object.fromEntries(
    Object.entries({ profile, goals, reminders, foods, days, savedMeals, chats }).filter(([, v]) => v !== undefined),
  ) as Partial<OliveState>;
}

export const EMPTY_ENTRIES: Entry[] = [];
export const EMPTY_CHAT: ChatMessage[] = [];
export const useDay = (date: string) => useOlive((s) => s.days[date] ?? EMPTY_ENTRIES);
export const useChat = (date: string) => useOlive((s) => s.chats[date] ?? EMPTY_CHAT);
