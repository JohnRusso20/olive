import { generateFoodImage } from "@/server/imageGen";
import { features } from "@/server/env";
import { guard } from "@/server/guard";

/** Generate a consistent studio-style image for a food. The client caches the result per food. */
export async function POST(req: Request) {
  const blocked = guard(req, "image", 24);
  if (blocked) return blocked;
  if (!features().images) return Response.json({ error: "images_unavailable" }, { status: 503 });
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name) return Response.json({ error: "name required" }, { status: 400 });
  try {
    const img = await generateFoodImage(name, body?.category, typeof body?.serving === "string" ? body.serving.slice(0, 60) : undefined);
    return Response.json(img);
  } catch (e) {
    console.error("image error", e);
    // Short, key-free reason so Settings can say why images aren't showing.
    const detail = e instanceof Error ? e.message.replace(/AIza[\w-]+|sk-[\w-]+/g, "[key]").slice(0, 200) : "unknown";
    return Response.json({ error: "generation failed", detail }, { status: 502 });
  }
}
