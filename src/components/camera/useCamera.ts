"use client";
import { useEffect, useRef, useState } from "react";

export type CamState = "starting" | "live" | "denied" | "unsupported";

/** Rear camera stream bound to a <video>. Stops tracks on unmount or when paused. */
export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CamState>(() => (typeof navigator !== "undefined" && !navigator.mediaDevices?.getUserMedia ? "unsupported" : "starting"));
  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) return;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then(async (s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        streamRef.current = s;
        const v = videoRef.current;
        if (v) { v.srcObject = s; await v.play().catch(() => {}); }
        setState("live");
      })
      .catch((e) => setState(e?.name === "NotAllowedError" ? "denied" : "unsupported"));
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setState("starting"); };
  }, [active]);

  /** Re-bind the live stream if something detached or paused the video (mode switches on iOS). */
  const ensure = () => {
    const v = videoRef.current, s = streamRef.current;
    if (!v || !s || !s.active) return;
    if (v.srcObject !== s) v.srcObject = s;
    if (v.paused) v.play().catch(() => {});
  };

  const capture = async (): Promise<Blob | null> => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    return new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  };
  return { videoRef, state, capture, ensure };
}
