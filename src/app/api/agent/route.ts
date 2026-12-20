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
 */
export async function POST(req: Request) {
  const blocked = guard(req, "agent", 40);
  if (blocked) return blocked;
  if (!env.anthropicKey) return Response.json({ error: "agent_unavailable" }, { status: 503 });

  const body = await req.json().catch(() => null);
  const messages = body?.messages as Anthropic.MessageParam[] | undefined;
  const context = typeof body?.context === "string" ? body.context.slice(0, 20_000) : "";
  if (!Array.isArray(messages) || !messages.length) return Response.json({ error: "messages required" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
      try {
        const s = anthropic().messages.stream({
          model: env.agentModel,
          max_tokens: 1500,
          system: [
            { type: "text", text: OLIVE_PERSONA, cache_control: { type: "ephemeral" } },
            { type: "text", text: context },
          ],
          tools: AGENT_TOOLS as unknown as Anthropic.Tool[],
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
