import { addDays, format, isSameDay, parseISO, startOfWeek, differenceInCalendarDays } from "date-fns";

export const todayKey = () => format(new Date(), "yyyy-MM-dd");
export const toKey = (d: Date) => format(d, "yyyy-MM-dd");
export const fromKey = (k: string) => parseISO(k);
export const shiftKey = (k: string, days: number) => toKey(addDays(fromKey(k), days));
export const diffKeys = (a: string, b: string) => differenceInCalendarDays(fromKey(a), fromKey(b));

export function dayTitle(k: string) {
  const d = fromKey(k);
  const now = new Date();
  if (isSameDay(d, now)) return "Today";
  if (isSameDay(d, addDays(now, -1))) return "Yesterday";
  if (isSameDay(d, addDays(now, 1))) return "Tomorrow";
  return format(d, "EEEE");
}

export const daySubtitle = (k: string) => format(fromKey(k), "EEEE, MMMM d");
export const shortDate = (k: string) => format(fromKey(k), "MMM d");

export function weekKeys(k: string) {
  const start = startOfWeek(fromKey(k), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => toKey(addDays(start, i)));
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** Which meal a log probably belongs to based on time. */
export function mealForTime(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 10.5) return "breakfast" as const;
  if (h < 15) return "lunch" as const;
  if (h < 17) return "snack" as const;
  if (h < 21) return "dinner" as const;
  return "snack" as const;
}
