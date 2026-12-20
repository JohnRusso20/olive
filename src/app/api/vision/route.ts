import type Anthropic from "@anthropic-ai/sdk";
import { anthropic } from "@/server/anthropic";
import { env } from "@/server/env";
import { guard } from "@/server/guard";
import { VISION_TOOL } from "@/services/agent/tools";

const MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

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
    const msg = await anthropic().messages.create({
      model: env.visionModel,
      max_tokens: 1200,
      system:
        "You are an expert dietitian estimating nutrition from meal photos. Identify each distinct food or drink, estimate the visible portion realistically (use plate/cup size cues), and give per-serving nutrition for that portion (quantity is 1). Be specific but concise with names. If the photo is a nutrition label, read it exactly.",
      tools: [VISION_TOOL as unknown as Anthropic.Tool],
      tool_choice: { type: "tool", name: VISION_TOOL.name },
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
    const tool = msg.content.find((c) => c.type === "tool_use");
    if (!tool || tool.type !== "tool_use") return Response.json({ error: "no result" }, { status: 502 });
    return Response.json(tool.input);
  } catch (e) {
    console.error("vision error", e);
    return Response.json({ error: "vision failed" }, { status: 502 });
  }
}
