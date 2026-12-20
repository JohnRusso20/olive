import type Anthropic from "@anthropic-ai/sdk";
import { anthropic } from "@/server/anthropic";
import { env } from "@/server/env";
import { guard } from "@/server/guard";
import { OLIVE_PERSONA } from "@/server/persona";
import { AGENT_TOOLS } from "@/services/agent/tools";

/**
 * Stateless agent step. The client owns the conversation and executes tools
 * locally (data is local-first), so each call is one model turn, streamed as NDJSON:
 *   {"type":"text","delta":"..."} ... {"type":"final","content":[...],"stop_reason":"..."}
 *
 * The system prompt is frozen (persona only). Per-turn state, such as the day's
 * entries, rides inside the newest user message, so every step of one tool loop
 * shares an identical prefix. Rebuilding state in `system` between steps both
 * confused the model (it saw its own additions as pre-existing) and can be
 * rejected by the API's thinking-history check.
 */
export async function POST(req: Request) {
  const blocked = guard(req, "agent", 40);
  if (blocked) return blocked;
  if (!env.anthropicKey) return Response.json({ error: "agent_unavailable" }, { status: 503 });

  const body = await req.json().catch(() => null);
  const messages = body?.messages as Anthropic.Beta.BetaMessageParam[] | undefined;
  if (!Array.isArray(messages) || !messages.length) return Response.json({ error: "messages required" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
      try {
        const s = anthropic().beta.messages.stream({
          model: env.agentModel,
          max_tokens: 8000,
          // Chat and simple logging: low effort keeps replies short and tool use tight.
          output_config: { effort: "low" },
          // If a safety classifier declines, the API retries on a fallback model in the same call.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: [{ type: "text", text: OLIVE_PERSONA, cache_control: { type: "ephemeral" } }],
          tools: AGENT_TOOLS as unknown as Anthropic.Beta.BetaTool[],
          messages,
        });
        s.on("text", (delta) => send({ type: "text", delta }));
        const final = await s.finalMessage();
        send({ type: "final", content: final.content, stop_reason: final.stop_reason });
      } catch (e) {
        console.error("agent error", e);
        send({ type: "error", message: e instanceof Error ? e.message : "agent error" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
