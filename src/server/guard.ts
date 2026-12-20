import "server-only";
import { env } from "./env";

/** Very small in-memory sliding-window limiter (per instance). Good enough to stop accidental loops. */
const hits = new Map<string, number[]>();

export function guard(req: Request, bucket: string, perMinute: number): Response | null {
  if (env.accessCode && req.headers.get("x-olive-code") !== env.accessCode) {
    return Response.json({ error: "locked" }, { status: 401 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= perMinute) return Response.json({ error: "slow down" }, { status: 429 });
  list.push(now);
  hits.set(key, list);
  return null;
}
