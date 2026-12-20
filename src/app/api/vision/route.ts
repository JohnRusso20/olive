import { anthropic } from "@/server/anthropic";
import { env } from "@/server/env";
import { guard } from "@/server/guard";
import { VISION_SCHEMA } from "@/services/agent/tools";

const MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const SYSTEM =
  "You are an expert dietitian estimating nutrition from meal photos. Identify each distinct food or drink, estimate the visible portion realistically (use plate and cup size as cues), and give nutrition for that whole portion as one serving. Keep names short and specific. If the photo is a nutrition label, read it exactly. If there is no food, return an empty items list.";

/** Photo → structured food list with estimated portions & nutrition. */
export async function POST(req: Request) {
  const blocked = guard(req, "vision", 20);
  if (blocked) return blocked;
  if (!env.anthropicKey) return Response.json({ error: "vision_unavailable" }, { status: 503 });

  const body = await req.json().catch(() => null);
  const data: string | undefined = body?.image;
  const mime: string = body?.mime ?? "image/jpeg";
  const hint: string = typeof body?.hint === "string" ? body.hint.slice(0, 300) : "";
  if (!data || !MIME.has(mime) || data.length > 7_000_000) return Response.json({ error: "bad image" }, { status: 400 });

  try {
    // Structured output, not a forced tool call: current models reject forced tool_choice.
    const msg = await anthropic().beta.messages.create({
      model: env.visionModel,
      max_tokens: 8000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: VISION_SCHEMA as unknown as Record<string, unknown> } },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mime as "image/jpeg", data } },
            { type: "text", text: hint ? `Context from the user: ${hint}` : "What's in this meal?" },
          ],
        },
      ],
    });
    if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
      console.error("vision stopped", msg.stop_reason);
      return Response.json({ error: "no result" }, { status: 502 });
    }
    const text = msg.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.items)) return Response.json({ error: "no result" }, { status: 502 });
    return Response.json(parsed);
  } catch (e) {
    console.error("vision error", e);
    return Response.json({ error: "vision failed" }, { status: 502 });
  }
}
