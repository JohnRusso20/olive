import type { FoodCategory } from "@/lib/types";

/** Appetizing pastel palettes per category, used by plate art + shader tint. */
export const PALETTE: Record<FoodCategory, string[]> = {
  fruit: ["#f28b82", "#f6b26b", "#ffd966", "#b6d7a8"],
  vegetable: ["#8db580", "#a9c98f", "#6e9f6a", "#e8a87c"],
  grain: ["#e9d3b0", "#dcc197", "#f1e3c8", "#c9a877"],
  bakery: ["#d9a46a", "#e8bf86", "#c68b52", "#f2d7a6"],
  protein: ["#c98b6b", "#dda483", "#b9785a", "#eac2a5"],
  seafood: ["#f4a68c", "#f7bfa9", "#e98e73", "#a9c98f"],
  dairy: ["#f7f1e8", "#efe6da", "#f4c7c3", "#e9dccb"],
  egg: ["#fff6e6", "#ffd15c", "#f9e7c4", "#ffc93c"],
  legume: ["#c7a46b", "#9c7b4d", "#b8c48f", "#e0cfa0"],
  nuts: ["#b9895e", "#d2a679", "#a3734a", "#e3c29c"],
  drink: ["#f6b7c1", "#fbd3c1", "#c8e2d6", "#f7e3a4"],
  coffee: ["#c49a77", "#e9d7c3", "#a8774f", "#f5ebdd"],
  sweet: ["#e9a7b4", "#7b4b3a", "#f5d0d7", "#c98d6f"],
  snack: ["#f2c46d", "#e8a65b", "#f7dc9a", "#d98f4e"],
  dish: ["#e7a774", "#b9c98f", "#f3d28c", "#d7896b"],
  salad: ["#9cc48a", "#c3dda5", "#7faf6e", "#f4a6a0"],
  soup: ["#e8936b", "#f2b58e", "#f7d2b4", "#c9714e"],
  sauce: ["#f0e2bc", "#c8d69b", "#e9b96b", "#fff4d6"],
};

export const tintFor = (c?: FoodCategory) => PALETTE[c ?? "dish"]?.[0] ?? "#e7a774";
