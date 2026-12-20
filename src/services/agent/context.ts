"use client";
import { format } from "date-fns";
import { dayTitle, fromKey } from "@/lib/dates";
import { entryTotal, fmtKcal, round, sumEntries } from "@/lib/nutrients";
import type { OliveState } from "@/store/useOlive";

/** Compact, model-friendly snapshot of everything Olive needs to know right now. */
export function buildContext(s: OliveState, date: string) {
  const now = new Date();
  const entries = s.days[date] ?? [];
  const t = sumEntries(entries);
  const g = s.goals;
  const lines: string[] = [];
  lines.push(`Now: ${format(now, "EEEE, MMMM d yyyy, h:mm a")} (local).`);
  lines.push(`Viewing day: ${date} (${dayTitle(date)}, ${format(fromKey(date), "EEE MMM d")}). Tools default to this day.`);
  if (s.profile.name) lines.push(`User's name: ${s.profile.name}.`);
  lines.push(`Daily goals: ${g.calories} calories · protein ${g.protein} g · carbs ${g.carbs} g · fat ${g.fat} g · fiber ${g.fiber} g.`);
  lines.push(
    `Viewed day so far: ${fmtKcal(t.calories)} calories · P ${round(t.protein)} · C ${round(t.carbs)} · F ${round(t.fat)} · fiber ${round(t.fiber)}. ` +
      `Remaining: ${fmtKcal(g.calories - t.calories)} calories · P ${round(g.protein - t.protein)} · C ${round(g.carbs - t.carbs)} · F ${round(g.fat - t.fat)} · fiber ${round(g.fiber - t.fiber)}.`,
  );
  if (entries.length) {
    lines.push("Entries on viewed day:");
    for (const e of entries) {
      const n = entryTotal(e);
      lines.push(`- [${e.id}] ${e.meal}: ${e.name}${e.brand ? ` (${e.brand})` : ""}, ${e.quantity} × ${e.serving.label} = ${Math.round(n.calories)} calories, P${round(n.protein)} C${round(n.carbs)} F${round(n.fat)}`);
    }
  } else lines.push("Nothing logged on the viewed day yet.");
  const frequent = Object.values(s.foods).sort((a, b) => b.useCount - a.useCount).slice(0, 12);
  if (frequent.length) {
    lines.push("User's most frequent foods (use search_history to get loggable ids):");
    lines.push(frequent.map((f) => `${f.name} (${f.serving.label}, ${Math.round(f.nutrients.calories)} calories, used ${f.useCount}×)`).join("; "));
  }
  return lines.join("\n");
}
