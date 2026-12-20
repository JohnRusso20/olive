import "server-only";

export const env = {
  anthropicKey: process.env.ANTHROPIC_API_KEY,
  // Logging meals is simple tool use: Haiku is fast and a fraction of the cost.
  agentModel: process.env.OLIVE_AGENT_MODEL || "claude-haiku-5-5",
  // Portion estimates from a photo are the hardest call in the app: Sonnet does them noticeably better.
  visionModel: process.env.OLIVE_VISION_MODEL || "claude-sonnet-5-5",
  geminiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
  // Nano Banana 2 Lite: the cheapest Gemini image model (1K only), generated once per food and cached.
  geminiImageModel: process.env.OLIVE_GEMINI_IMAGE_MODEL || "gemini-3.1-flash-lite-image",
  geminiImageSize: process.env.OLIVE_GEMINI_IMAGE_SIZE || "1K",
  openaiKey: process.env.OPENAI_API_KEY,
  // Backup when Gemini fails: low quality, about $0.025 an image.
  openaiImageModel: process.env.OLIVE_OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare",
  usdaKey: process.env.USDA_API_KEY || "DEMO_KEY",
  accessCode: process.env.OLIVE_ACCESS_CODE,
};

export const features = () => ({
  agent: !!env.anthropicKey,
  vision: !!env.anthropicKey,
  images: !!(env.geminiKey || env.openaiKey),
  imageProvider: env.geminiKey && env.openaiKey ? "gemini+openai" : env.geminiKey ? "gemini" : env.openaiKey ? "openai" : null,
  requiresCode: !!env.accessCode,
  build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
});

/** Server-side refusal fallbacks exist for the larger models only; Haiku rejects the parameter. */
export const fallbackParams = (model: string) =>
  /sonnet-5-5|opus-5|fable-5|mythos-5/.test(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {};
