"use client";
import type { FoodCandidate } from "@/lib/types";
import { apiFetch } from "./api";

export async function lookupBarcode(code: string): Promise<FoodCandidate | null> {
  const r = await apiFetch(`/api/barcode/${code}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("lookup failed");
  return (await r.json()).product as FoodCandidate;
}

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };

/**
 * Continuously scan a playing <video> for EAN/UPC codes.
 * Uses the native BarcodeDetector when present, ZXing otherwise. Returns a stop fn.
 */
export async function startScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  let stopped = false;
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (BD) {
    try {
      const det = new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      const tick = async () => {
        if (stopped) return;
        try {
          if (video.readyState >= 2) {
            const res = await det.detect(video);
            if (res[0]?.rawValue) { onCode(res[0].rawValue); return; }
          }
        } catch {}
        setTimeout(tick, 120);
      };
      tick();
      return () => { stopped = true; };
    } catch { /* fall through to zxing */ }
  }
  const { BrowserMultiFormatReader, DecodeHintType, BarcodeFormat } = await import("@zxing/library");
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  const reader = new BrowserMultiFormatReader(hints, 150);
  reader.decodeFromVideoElementContinuously(video, (result) => {
    if (result && !stopped) { stopped = true; onCode(result.getText()); reader.reset(); }
  });
  return () => { stopped = true; reader.reset(); };
}
