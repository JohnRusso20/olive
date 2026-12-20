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
  // ZXing fallback (iOS Safari). We decode frames ourselves instead of using
  // BrowserMultiFormatReader: its reset() clears video.srcObject, which left the
  // shared camera <video> black when switching back to photo mode.
  const { MultiFormatReader, DecodeHintType, BarcodeFormat, BinaryBitmap, HybridBinarizer, HTMLCanvasElementLuminanceSource } = await import("@zxing/library");
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const reader = new MultiFormatReader();
  reader.setHints(hints);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const tick = () => {
    if (stopped || !ctx) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const s = Math.min(1, 1000 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * s);
      canvas.height = Math.round(video.videoHeight * s);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      try {
        const result = reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(new HTMLCanvasElementLuminanceSource(canvas))));
        if (result && !stopped) { stopped = true; onCode(result.getText()); return; }
      } catch { /* no code in this frame */ }
    }
    setTimeout(tick, 150);
  };
  tick();
  return () => { stopped = true; reader.reset(); };
}
