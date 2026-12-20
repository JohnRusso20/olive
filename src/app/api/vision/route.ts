import { anthropic } from "@/server/anthropic";
import { env, fallbackParams } from "@/server/env";
import { guard } from "@/server/guard";
import { VISION_SCHEMA } from "@/services/agent/tools";

const MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const SYSTEM = `You are a registered dietitian estimating nutrition from a meal photo.

1. List each distinct food or drink you can see. Split a plate into its parts (salmon, rice, broccoli), but keep a single prepared item whole (a sandwich, a slice of pizza, a burrito).
2. Estimate each portion from visual cues: a dinner plate is about 10 to 11 inches, a side plate 7 to 8, a mug about 12 oz, a fork about 7 inches, a palm of meat about 3 to 4 oz. Give the portion in everyday units (oz, cups, slices, pieces) and your best estimate in grams.
3. Account for what you can't see but is almost always there: cooking oil or butter on sauteed and roasted food, dressing on a dressed salad, cream and sugar in a coffee drink that looks light and sweet, cheese and mayo in sandwiches.
4. Use typical USDA or chain-restaurant values for that whole portion, given as one serving. Make sure calories roughly match 4 x protein + 4 x carbs + 9 x fat.
5. Names are short and specific in Title case ("Grilled Chicken Thigh", "Oat Milk Latte"). The title names the whole meal in a few words.
6. Confidence is 0.9 when the food and portion are clear, around 0.6 when the portion or a hidden ingredient is a guess, lower when you are unsure what it is.

If the photo is a nutrition label or package, read the numbers exactly for one serving. If there is no food, return an empty items list.`;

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
      ...fallbackParams(env.visionModel),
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
