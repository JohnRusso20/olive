"use client";
import { create } from "zustand";
import { apiFetch } from "./api";

export interface Features {
  agent: boolean;
  vision: boolean;
  images: boolean;
  imageProvider: string | null;
  requiresCode: boolean;
  /** Short commit id of the deployed build (Vercel), so you can tell which version is live. */
  build?: string;
  /** Last image-generation failure this session, for Settings. */
  imageError?: string;
}

interface FeatureState extends Features { loaded: boolean; load(): Promise<void> }

export const useFeatures = create<FeatureState>()((set, get) => ({
  agent: false, vision: false, images: false, imageProvider: null, requiresCode: false, loaded: false,
  async load() {
    if (get().loaded) return;
    try {
      const r = await apiFetch("/api/status");
      if (r.ok) set({ ...(await r.json()), loaded: true });
      else set({ loaded: true });
    } catch { set({ loaded: true }); }
  },
}));
