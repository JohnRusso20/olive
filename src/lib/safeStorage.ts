/**
 * localStorage when the browser allows it, otherwise an in-memory stand-in.
 * Sandboxed frames and some private modes throw on access; Olive should still
 * run there (data just won't outlive the tab).
 */
const memory = new Map<string, string>();
const memoryStorage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, String(v)),
  removeItem: (k) => void memory.delete(k),
};

let cached: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null = null;

export function safeStorage() {
  if (cached) return cached;
  try {
    const ls = window.localStorage;
    const probe = "__olive_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    cached = ls;
  } catch {
    cached = memoryStorage;
  }
  return cached;
}
