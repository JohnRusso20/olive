export const uid = (p = "") =>
  p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

/** Stable key for deduping foods by name + brand. */
export const foodKey = (name: string, brand?: string) =>
  `${name}|${brand ?? ""}`.toLowerCase().replace(/[^a-z0-9|]+/g, " ").trim();

export function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
