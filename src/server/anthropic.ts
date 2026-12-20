import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "./env";

let client: Anthropic | null = null;
export function anthropic() {
  if (!env.anthropicKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return (client ??= new Anthropic({ apiKey: env.anthropicKey }));
}
