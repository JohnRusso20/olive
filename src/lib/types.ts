/** Core domain types for Olive. Nutrient values are per ONE serving. */

export type MealKey = "breakfast" | "lunch" | "dinner" | "snack";

export const MEALS: { key: MealKey; label: string; short: string }[] = [
  { key: "breakfast", label: "Breakfast", short: "Breakfast" },
  { key: "lunch", label: "Lunch", short: "Lunch" },
  { key: "dinner", label: "Dinner", short: "Dinner" },
  { key: "snack", label: "Snacks & dessert", short: "Snacks" },
];

export interface Nutrients {
  calories: number;
  protein: number; // g
  carbs: number; // g
  fat: number; // g
  fiber: number; // g
  sugar?: number; // g
  satFat?: number; // g
  sodium?: number; // mg
  cholesterol?: number; // mg
}

export type NutrientKey = keyof Nutrients;

export interface Serving {
  /** Human label, e.g. "1 cup", "2 slices", "1 latte (16 oz)" */
  label: string;
  /** Grams in one serving, when known */
  grams?: number;
}

export type FoodSource = "local" | "usda" | "off" | "photo" | "manual" | "agent";

export type FoodCategory =
  | "fruit"
  | "vegetable"
  | "grain"
  | "bakery"
  | "protein"
  | "seafood"
  | "dairy"
  | "egg"
  | "legume"
  | "nuts"
  | "drink"
  | "coffee"
  | "sweet"
  | "snack"
  | "dish"
  | "salad"
  | "soup"
  | "sauce";

/** A food in the user's library (auto-saved on every log). */
export interface Food {
  id: string;
  name: string;
  brand?: string;
  serving: Serving;
  nutrients: Nutrients;
  source: FoodSource;
  category?: FoodCategory;
  barcode?: string;
  favorite?: boolean;
  createdAt: number;
  lastUsedAt: number;
  useCount: number;
}

/** A logged item on a specific day. Snapshot so later library edits don't rewrite history. */
export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealKey;
  foodId: string;
  name: string;
  brand?: string;
  serving: Serving;
  nutrients: Nutrients; // per serving
  quantity: number; // servings
  category?: FoodCategory;
  photoId?: string; // user photo in IndexedDB
  createdAt: number;
}

export interface MealItem {
  foodId: string;
  name: string;
  brand?: string;
  serving: Serving;
  nutrients: Nutrients;
  quantity: number;
  category?: FoodCategory;
}

export interface SavedMeal {
  id: string;
  name: string;
  meal?: MealKey;
  items: MealItem[];
  createdAt: number;
  lastUsedAt: number;
  useCount: number;
}

export interface Goals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface ReminderSettings {
  enabled: boolean;
  times: Record<MealKey, string>; // "HH:MM"
  active: Record<MealKey, boolean>;
}

export interface Profile {
  name: string;
  onboarded: boolean;
  createdAt: number;
}

/** A food candidate from any search source, not yet in the library. */
export interface FoodCandidate {
  key: string;
  name: string;
  brand?: string;
  serving: Serving;
  nutrients: Nutrients;
  source: FoodSource;
  category?: FoodCategory;
  barcode?: string;
  /** Present when the candidate is already a library item */
  foodId?: string;
}

export interface ActionReceipt {
  kind: "added" | "updated" | "removed" | "copied" | "goals";
  label: string;
  detail?: string;
  entryIds?: string[];
  date?: string;
  /** For undoing removals / edits */
  removed?: Entry[];
  before?: Entry;
  undone?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  actions?: ActionReceipt[];
  photoId?: string;
  createdAt: number;
}
