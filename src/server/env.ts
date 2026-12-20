import "server-only";

export const env = {
  anthropicKey: process.env.ANTHROPIC_API_KEY,
  agentModel: process.env.OLIVE_AGENT_MODEL || "claude-sonnet-5-5",
  visionModel: process.env.OLIVE_VISION_MODEL || "claude-sonnet-5-5",
  geminiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
  // Nano Banana 2: noticeably better food photos than the Lite model for a few cents more, cached per food.
  geminiImageModel: process.env.OLIVE_GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
  geminiImageSize: process.env.OLIVE_GEMINI_IMAGE_SIZE || "1K",
  openaiKey: process.env.OPENAI_API_KEY,
  openaiImageModel: process.env.OLIVE_OPENAI_IMAGE_MODEL || "gpt-image-1.5",
  usdaKey: process.env.USDA_API_KEY || "DEMO_KEY",
  accessCode: process.env.OLIVE_ACCESS_CODE,
};

export const features = () => ({
  agent: !!env.anthropicKey,
  vision: !!env.anthropicKey,
  images: !!(env.geminiKey || env.openaiKey),
  imageProvider: env.geminiKey ? "gemini" : env.openaiKey ? "openai" : null,
  requiresCode: !!env.accessCode,
});
