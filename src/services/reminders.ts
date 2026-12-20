"use client";
/**
 * Meal reminders. Browsers can't schedule notifications for a closed web app
 * without a push server, so Olive combines three layers:
 *  1. notifications fired while the app/tab is alive (service worker showNotification)
 *  2. gentle in-app nudges on empty meals past their time (see MealCard)
 *  3. a downloadable .ics with daily recurring alarms — reliable on iPhone.
 */
import { todayKey } from "@/lib/dates";
import { MEALS, type MealKey, type ReminderSettings } from "@/lib/types";
import { useOlive } from "@/store/useOlive";

let timers: number[] = [];

export async function registerSW() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try { return await navigator.serviceWorker.register("./sw.js"); } catch { return null; }
}

export async function requestNotifications(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

const COPY: Record<MealKey, [string, string]> = {
  breakfast: ["Good morning ☀️", "What did breakfast look like? Tell Olive in a sentence."],
  lunch: ["Lunch check-in", "Snap a photo or tell Olive what you had."],
  dinner: ["Dinner time 🌙", "Log dinner in a tap so tomorrow-you can relax."],
  snack: ["Little snack?", "If you had something, Olive can add it for you."],
};

async function notify(meal: MealKey) {
  const reg = await navigator.serviceWorker?.getRegistration();
  const [title, body] = COPY[meal];
  const opts = { body, tag: `olive-${meal}`, icon: "/icon-192.png", badge: "/icon-192.png", data: { meal } };
  if (reg) reg.showNotification(title, opts);
  else new Notification(title, opts);
}

export function scheduleReminders(r: ReminderSettings) {
  timers.forEach(clearTimeout);
  timers = [];
  if (!r.enabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const now = new Date();
  for (const { key } of MEALS) {
    if (!r.active[key]) continue;
    const [h, m] = r.times[key].split(":").map(Number);
    const at = new Date(now); at.setHours(h, m, 0, 0);
    const ms = at.getTime() - now.getTime();
    if (ms <= 0 || ms > 24 * 3600e3) continue;
    timers.push(window.setTimeout(() => {
      const logged = (useOlive.getState().days[todayKey()] ?? []).some((e) => e.meal === key);
      if (!logged) notify(key);
    }, ms));
  }
  // re-plan just after midnight
  const midnight = new Date(now); midnight.setHours(24, 0, 30, 0);
  timers.push(window.setTimeout(() => scheduleReminders(useOlive.getState().reminders), midnight.getTime() - now.getTime()));
}

export function remindersIcs(r: ReminderSettings) {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Olive//Meal reminders//EN", "CALSCALE:GREGORIAN"];
  for (const { key, label } of MEALS) {
    if (!r.active[key]) continue;
    const [h, m] = r.times[key].split(":");
    lines.push(
      "BEGIN:VEVENT",
      `UID:olive-${key}-${ymd}@olive.app`,
      `DTSTAMP:${ymd}T000000Z`,
      `DTSTART:${ymd}T${h}${m}00`,
      "DURATION:PT5M",
      "RRULE:FREQ=DAILY",
      `SUMMARY:Log ${label.toLowerCase()} in Olive`,
      `DESCRIPTION:${COPY[key][1]}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${COPY[key][0]}`, "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcs(r: ReminderSettings) {
  const blob = new Blob([remindersIcs(r)], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "olive-meal-reminders.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
