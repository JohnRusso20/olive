import { remoteSearch } from "@/server/nutritionSources";

/** Remote nutrition search (USDA FoodData Central + Open Food Facts). Local DB + history are searched on-device. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80);
  if (!q || q.length < 2) return Response.json({ results: [] });
  try {
    const results = await remoteSearch(q);
    return Response.json({ results }, { headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } });
  } catch {
    return Response.json({ results: [] });
  }
}
