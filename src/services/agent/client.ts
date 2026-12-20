"use client";
/**
 * The agent loop. The server is a stateless model proxy; this client streams each
 * turn, executes tool calls locally and loops until the model is done.
 */
import type { ActionReceipt, ChatMessage } from "@/lib/types";
import { useOlive } from "@/store/useOlive";
import { apiFetch } from "../api";
import { useFeatures } from "../features";
import { buildContext } from "./context";
import { executeTool } from "./executor";
import { offlineAgent } from "./offline";

type Block =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };
interface Msg { role: "user" | "assistant"; content: string | Block[] }

export interface AgentCallbacks {
  onText(delta: string): void;
  onReceipts(r: ActionReceipt[]): void;
  onStatus?(s: "thinking" | "working" | "writing"): void;
}

function historyToMessages(history: ChatMessage[]): Msg[] {
  const out: Msg[] = [];
  for (const m of history.slice(-16)) {
    let text = m.text;
    if (m.actions?.length) text += `\n[Changes made: ${m.actions.map((a) => `${a.label}${a.detail ? ` (${a.detail})` : ""}${a.undone ? " (later undone)" : ""}`).join("; ")}]`;
    if (m.photoId) text = `[shared a photo] ${text}`;
    if (!text.trim()) continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content = `${last.content}\n\n${text}`;
    else out.push({ role: m.role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

async function streamTurn(messages: Msg[], cb: AgentCallbacks, signal?: AbortSignal) {
  const r = await apiFetch("/api/agent", { method: "POST", body: JSON.stringify({ messages }), signal });
  // 503: no key configured; 404: deployed without API routes (static demo)
  if (r.status === 503 || r.status === 404) throw new OfflineError();
  if (!r.ok || !r.body) throw new Error(`agent ${r.status}`);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let final: { content: Block[]; stop_reason: string } | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.type === "text") { cb.onStatus?.("writing"); cb.onText(ev.delta); }
      else if (ev.type === "final") final = ev;
      else if (ev.type === "error") throw new Error(ev.message);
    }
  }
  if (!final) throw new Error("no final message");
  return final;
}

class OfflineError extends Error {}

export async function runAgent(
  opts: { date: string; history: ChatMessage[]; text: string; photo?: { data: string; mime: string } },
  cb: AgentCallbacks,
  signal?: AbortSignal,
): Promise<{ offline: boolean }> {
  const messages = historyToMessages(opts.history);
  // Snapshot the day once, as of this message. It goes in the user turn (not the
  // system prompt) so it stays fixed while the tool loop below changes the day.
  const snapshot = buildContext(useOlive.getState(), opts.date);
  const userContent: Block[] = [{ type: "text", text: `<day_snapshot note="as of this message, before any changes you make now">\n${snapshot}\n</day_snapshot>` }];
  if (opts.photo) userContent.push({ type: "image", source: { type: "base64", media_type: opts.photo.mime, data: opts.photo.data } });
  userContent.push({ type: "text", text: opts.text || "Here's a photo of what I'm eating." });
  messages.push({ role: "user", content: userContent });

  try {
    const f = useFeatures.getState();
    if (f.loaded && !f.agent) throw new OfflineError(); // skip a round trip we know will fail
    let wrote = false;
    for (let step = 0; step < 8; step++) {
      cb.onStatus?.("thinking");
      if (wrote) cb.onText("\n\n");
      const turn = await streamTurn(messages, {
        ...cb,
        onText: (d) => { wrote = true; cb.onText(d); },
      }, signal);
      messages.push({ role: "assistant", content: turn.content });
      const uses = turn.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
      if (turn.stop_reason === "refusal" && !wrote) cb.onText("I can't help with that one, but I'm happy to log food or talk through your day.");
      if (turn.stop_reason !== "tool_use" || !uses.length) break;
      cb.onStatus?.("working");
      const results: Block[] = [];
      for (const u of uses) {
        const out = await executeTool(u.name, u.input, opts.date);
        if (out.receipts.length) cb.onReceipts(out.receipts);
        results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out.result), is_error: out.isError });
      }
      messages.push({ role: "user", content: results });
    }
    return { offline: false };
  } catch (e) {
    if (e instanceof OfflineError || (e instanceof TypeError && !navigator.onLine)) {
      const res = offlineAgent(opts.date, opts.text);
      cb.onReceipts(res.receipts);
      // type it out so it still feels alive
      for (const w of res.text.split(/(\s+)/)) { cb.onText(w); await new Promise((r) => setTimeout(r, 14)); }
      return { offline: true };
    }
    throw e;
  }
}
