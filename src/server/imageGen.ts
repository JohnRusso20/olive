import "server-only";
import { env } from "./env";

const VESSEL: Record<string, string> = {
  coffee: "in a small handmade ceramic cup in warm off-white glaze (a clear tumbler if it is iced)",
  drink: "in a clear, thin-walled glass tumbler",
  soup: "in a shallow off-white ceramic bowl",
  salad: "in a wide, shallow off-white ceramic bowl",
  grain: "in a small off-white ceramic bowl",
  sauce: "in a tiny off-white ceramic ramekin",
  fruit: "resting directly on the surface, arranged simply",
  nuts: "in a small off-white ceramic dish",
  snack: "on a small off-white ceramic plate",
  sweet: "on a small off-white ceramic dessert plate",
  bakery: "on a small off-white ceramic plate",
};

/**
 * One house style for every food so the diary reads as a single curated set.
 * Gemini image models follow descriptive, photographic prose better than keyword lists.
 */
export function foodImagePrompt(name: string, category?: string, serving?: string) {
  const vessel = VESSEL[category ?? ""] ?? "on a matte off-white handmade ceramic plate";
  return [
    `A professional studio food photograph of a single serving of ${name}${serving ? ` (${serving})` : ""}, ${vessel}.`,
    "The food looks real, fresh and appetizing, plated simply the way a good cafe would serve it, with accurate colors and textures.",
    "Shot from a 45 degree angle with a 100mm lens, the subject centered and filling about 60 percent of the frame.",
    "Soft, diffused daylight from the left creates gentle highlights and a soft natural shadow.",
    "The background is a seamless, smooth warm blush-beige paper (hex F3EAE4) with nothing else in the scene.",
    "Calm, minimal, editorial look with a shallow depth of field and a slightly warm grade.",
    "No people, hands, cutlery, napkins, packaging, labels, text, logos or extra props.",
  ].join(" ");
}

/** Cheapest first. Unknown or retired IDs are skipped automatically. */
const GEMINI_MODELS = ["gemini-3.1-flash-lite-image", "gemini-2.5-flash-image"];
/** Backup provider, cheapest working model first. Older IDs are kept in case the newer ones aren't on the account. */
const OPENAI_MODELS = ["gpt-image-2.6-flare", "gpt-image-1.5", "gpt-image-1-mini"];
const working: Record<string, string | null> = { gemini: null, openai: null };

type Img = { data: string; mime: string };

/** Try one provider's models in order; remember the one that works so later calls go straight to it. */
async function tryProvider(provider: "gemini" | "openai", preferred: string, list: string[], run: (model: string) => Promise<Img>) {
  const chain = working[provider] ? [working[provider]!] : [...new Set([preferred, ...list])];
  let lastErr: unknown;
  for (const model of chain) {
    try {
      const img = await run(model);
      working[provider] = model;
      return img;
    } catch (e) {
      lastErr = e;
      if (working[provider] === model) working[provider] = null;
      if (!(e instanceof ModelUnavailable)) break; // a real failure (bad key, quota, timeout): move to the next provider
    }
  }
  throw lastErr;
}

/** Gemini first (cheapest); if it fails for any reason, OpenAI. */
export async function generateFoodImage(name: string, category?: string, serving?: string): Promise<Img> {
  const prompt = foodImagePrompt(name, category, serving);
  const errors: string[] = [];
  if (env.geminiKey) {
    try { return await tryProvider("gemini", env.geminiImageModel, GEMINI_MODELS, (m) => gemini(m, prompt)); }
    catch (e) { errors.push(e instanceof Error ? e.message : String(e)); }
  }
  if (env.openaiKey) {
    try { return await tryProvider("openai", env.openaiImageModel, OPENAI_MODELS, (m) => openai(m, prompt)); }
    catch (e) { errors.push(e instanceof Error ? e.message : String(e)); }
  }
  throw new Error(errors.length ? errors.join(" | ") : "No image provider configured");
}

class ModelUnavailable extends Error {}

async function gemini(model: string, prompt: string) {
  const gen3 = !model.startsWith("gemini-2");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.geminiKey! },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ["IMAGE"],
        imageConfig: gen3 ? { aspectRatio: "1:1", imageSize: env.geminiImageSize } : { aspectRatio: "1:1" },
      },
    }),
    signal: AbortSignal.timeout(50_000),
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 400);
    // 404: unknown or retired model. 400 mentioning the model/modality: this model can't do it.
    if (res.status === 404 || (res.status === 400 && /model|modalit|not supported|imageSize/i.test(text))) throw new ModelUnavailable(`Gemini ${model} ${res.status}: ${text}`);
    throw new Error(`Gemini ${model} ${res.status}: ${text}`);
  }
  const json = await res.json();
  const parts: { inlineData?: { mimeType: string; data: string } }[] = json?.candidates?.[0]?.content?.parts ?? [];
  const img = parts.find((p) => p.inlineData?.data);
  if (!img?.inlineData) throw new Error(`Gemini ${model} returned no image (${json?.candidates?.[0]?.finishReason ?? json?.promptFeedback?.blockReason ?? "unknown"})`);
  return { data: img.inlineData.data, mime: img.inlineData.mimeType || "image/png" };
}

async function openai(model: string, prompt: string) {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.openaiKey}` },
    body: JSON.stringify({ model, prompt, size: "1024x1024", quality: "low", n: 1, output_format: "webp" }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    // Unknown, retired or not-enabled model: try the next one in the chain.
    if (res.status === 404 || (res.status === 400 && /model/i.test(text)) || (res.status === 403 && /model|verif/i.test(text))) throw new ModelUnavailable(`OpenAI ${model} ${res.status}: ${text}`);
    throw new Error(`OpenAI ${model} ${res.status}: ${text}`);
  }
  const json = await res.json();
  const b64 = json?.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image");
  return { data: b64 as string, mime: "image/webp" };
}
