"use client";
import { safeStorage } from "@/lib/safeStorage";

/** fetch wrapper that attaches the optional access code. */
export const CODE_KEY = "olive-access-code";

export function apiFetch(input: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const code = typeof window !== "undefined" ? safeStorage().getItem(CODE_KEY) : null;
  if (code) headers.set("x-olive-code", code);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  return fetch(input, { ...init, headers });
}
