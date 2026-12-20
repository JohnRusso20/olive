import "server-only";
import { env } from "./env";

const VESSEL: Record<string, string> = {
  coffee: "in a simple handmade matte ceramic cup (or a clear glass if iced) on a small saucer",
  drink: "in a clear, elegant glass",
  soup: "in a shallow matte ceramic bowl",
  salad: "in a wide matte ceramic bowl",
  grain: "in a matte ceramic bowl",
  sauce: "in a tiny matte ceramic ramekin",
  fruit: "arranged simply on a small matte ceramic plate",
  nuts: "in a small matte ceramic dish",
  snack: "on a small matte ceramic plate",
};

/** One consistent studio style for every food so the diary looks like a curated set. */
export function foodImagePrompt(name: string, category?: string, serving?: string) {
  const vessel = VESSEL[category ?? ""] ?? "on a matte, off-white handmade ceramic plate";
  return [
    `A single serving of ${name}${serving ? ` (${serving})` : ""}, ${vessel}.`,
    "Premium editorial food still life photographed in a bright studio.",
    "Centered subject, three-quarter overhead angle, soft diffused window light from the upper left, gentle natural contact shadow.",
    "Seamless warm blush-cream paper backdrop (#F3EAE4) with generous negative space.",
    "True-to-life, appetizing colors, subtle film grain, shallow depth of field.",
    "Minimal styling: no props, no hands, no cutlery, no text, no logos, no packaging.",
    "Square 1:1 composition.",
  ].join(" ");
}

export async function generateFoodImage(name: string, category?: string, serving?: string): Promise<{ data: string; mime: string }> {
  const prompt = foodImagePrompt(name, category, serving);
  if (env.geminiKey) {
    try {
      return await gemini(prompt, ["IMAGE"]);
    } catch (e) {
      // Some image models require TEXT alongside IMAGE
      try { return await gemini(prompt, ["TEXT", "IMAGE"]); } catch { if (!env.openaiKey) throw e; }
    }
  }
  if (env.openaiKey) return openai(prompt);
  throw new Error("No image provider configured");
}

async function gemini(prompt: string, modalities: string[]) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiImageModel}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.geminiKey! },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: modalities, imageConfig: { aspectRatio: "1:1" } },
      }),
      signal: AbortSignal.timeout(45_000),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  const parts: { inlineData?: { mimeType: string; data: string } }[] = json?.candidates?.[0]?.content?.parts ?? [];
  const img = parts.find((p) => p.inlineData?.data);
  if (!img?.inlineData) throw new Error("Gemini returned no image");
  return { data: img.inlineData.data, mime: img.inlineData.mimeType || "image/png" };
}

async function openai(prompt: string) {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.openaiKey}` },
    body: JSON.stringify({ model: env.openaiImageModel, prompt, size: "1024x1024", quality: "low", n: 1, output_format: "webp" }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json = await res.json();
  const b64 = json?.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image");
  return { data: b64 as string, mime: "image/webp" };
}
