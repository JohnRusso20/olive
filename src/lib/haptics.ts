/** Best-effort haptics: vibration API where available (Android). iOS Safari ignores it. */
export function haptic(kind: "tick" | "soft" | "success" | "warn" = "soft") {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  const p = { tick: 4, soft: 10, success: [10, 40, 14], warn: [20, 50, 20] }[kind];
  try { navigator.vibrate(p as number | number[]); } catch {}
}
