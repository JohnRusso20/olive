"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { dayTitle, shortDate, todayKey } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { uid } from "@/lib/id";
import { sumEntries, calText } from "@/lib/nutrients";
import type { ActionReceipt, ChatMessage } from "@/lib/types";
import { runAgent } from "@/services/agent/client";
import { undoReceipt } from "@/services/agent/executor";
import { blobToB64, compress } from "@/services/blobs";
import { useFeatures } from "@/services/features";
import { savePhoto, usePhotoUrl } from "@/services/photos";
import { useChat, useOlive } from "@/store/useOlive";
import { useUI, type SheetSpec } from "@/store/useUI";
import { Close, Image as ImageIcon, Send, Trash } from "../ui/Icons";
import { Pressable } from "../ui/Pressable";
import { Sheet } from "../ui/Sheet";
import { OliveAvatar } from "./OliveAvatar";
import { Receipt } from "./Receipt";

interface Streaming { id: string; text: string; actions: ActionReceipt[]; status: "thinking" | "working" | "writing" }

const SUGGESTIONS = ["Two eggs, sourdough toast and an oat latte", "Same breakfast as yesterday", "How am I doing today?", "What should I have for dinner?"];

/** Tiny formatter: paragraphs + **bold** + bullet lines. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="mb-2 last:mb-0">
          {para.split("\n").map((line, j) => (
            <span key={j} className={line.trim().startsWith("- ") ? "block pl-3" : "block"}>
              {line.replace(/^\s*-\s/, "• ").split(/(\*\*[^*]+\*\*)/).map((seg, k) => (seg.startsWith("**") ? <strong key={k} className="font-semibold">{seg.slice(2, -2)}</strong> : seg))}
            </span>
          ))}
        </p>
      ))}
    </>
  );
}

function UserPhoto({ id }: { id: string }) {
  const url = usePhotoUrl(id);
  return url ? <img src={url} alt="" className="mb-1.5 ml-auto h-36 w-36 rounded-[20px] object-cover shadow-md" /> : null;
}

export function AgentSheet({ id, depth, spec }: { id: string; depth: number; spec: Extract<SheetSpec, { type: "agent" }> }) {
  const date = useUI((s) => s.date);
  const ui = useUI();
  const chat = useChat(date);
  const addChat = useOlive((s) => s.addChat);
  const patchChat = useOlive((s) => s.patchChat);
  const clearChat = useOlive((s) => s.clearChat);
  const name = useOlive((s) => s.profile.name);
  const goals = useOlive((s) => s.goals);
  const dayEntries = useOlive((s) => s.days[date]);
  const agentOn = useFeatures((s) => s.agent);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ id: string; data: string; url: string } | null>(null);
  const [streaming, setStreaming] = useState<Streaming | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sentPrompt = useRef(false);
  const left = goals.calories - sumEntries(dayEntries ?? []).calories;

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [chat.length, streaming?.text, streaming?.actions.length]);

  const send = async (raw?: string) => {
    const msg = (raw ?? text).trim();
    if ((!msg && !photo) || streaming) return;
    haptic("soft");
    const history = chat;
    const user: ChatMessage = { id: uid("u_"), role: "user", text: msg, photoId: photo?.id, createdAt: Date.now() };
    addChat(date, user);
    setText("");
    const p = photo;
    setPhoto(null);
    const sid = uid("a_");
    const st: Streaming = { id: sid, text: "", actions: [], status: "thinking" };
    setStreaming(st);
    const acc = { text: "", actions: [] as ActionReceipt[] };
    try {
      if (p && !agentOn) {
        acc.text = "I can’t see photos in on-device mode yet. Tell me what’s in it and I’ll log it.";
      } else {
        await runAgent(
          { date, history, text: msg, photo: p ? { data: p.data, mime: "image/jpeg" } : undefined },
          {
            onText: (d) => { acc.text += d; setStreaming((s) => (s ? { ...s, text: acc.text, status: "writing" } : s)); },
            onReceipts: (r) => { acc.actions.push(...r); haptic("success"); setStreaming((s) => (s ? { ...s, actions: [...acc.actions] } : s)); },
            onStatus: (status) => setStreaming((s) => (s ? { ...s, status } : s)),
          },
        );
      }
    } catch (e) {
      console.error(e);
      // If something already changed, the receipts say what happened; don't claim nothing did.
      acc.text ||= acc.actions.length ? "Done. It's all on the receipt below." : "That didn't go through. Mind sending it again?";
    }
    addChat(date, { id: sid, role: "assistant", text: acc.text.trim(), actions: acc.actions, createdAt: Date.now() });
    setStreaming(null);
  };

  useEffect(() => {
    if (spec.prompt && !sentPrompt.current) { sentPrompt.current = true; setTimeout(() => send(spec.prompt), 350); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const attach = async (f: File) => {
    const id = await savePhoto(f);
    const small = await compress(f, 1280, "image/jpeg", 0.85);
    setPhoto({ id, data: await blobToB64(small), url: URL.createObjectURL(small) });
  };

  const undo = (m: ChatMessage, idx: number) => {
    const r = m.actions![idx];
    undoReceipt(r);
    haptic("warn");
    patchChat(date, m.id, { actions: m.actions!.map((a, i) => (i === idx ? { ...a, undone: true } : a)) });
  };

  const empty = !chat.length && !streaming;

  return (
    <Sheet
      id={id}
      depth={depth}
      detent="large"
      header={
        <div className="flex items-center gap-3 px-5 pb-3 pt-1">
          <OliveAvatar size={38} thinking={!!streaming} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-display text-[26px] leading-none">Olive</span>
              {!agentOn && <span className="rounded-full bg-[rgb(43_35_32/0.06)] px-2 py-0.5 text-[10.5px] font-medium text-ink-3">on-device</span>}
            </div>
            <div className="mt-0.5 text-[12px] text-ink-3">{date === todayKey() ? "Today" : dayTitle(date)} · {shortDate(date)}</div>
          </div>
          {chat.length > 0 && (
            <Pressable aria-label="Clear conversation" onClick={() => clearChat(date)} className="grid h-9 w-9 place-items-center rounded-full text-ink-3"><Trash size={17} /></Pressable>
          )}
          <Pressable aria-label="Close" onClick={() => ui.close(id)} className="grid h-9 w-9 place-items-center rounded-full bg-[rgb(43_35_32/0.05)]"><Close size={18} /></Pressable>
        </div>
      }
    >
      <div className="scroll-y flex-1 px-5 pb-4" data-testid="agent-thread">
        {empty && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 24 }} className="pt-8">
            <OliveAvatar size={64} />
            <h3 className="font-display mt-5 text-[36px] leading-[1.05]">Hi{name ? ` ${name}` : ""},<br /><span className="italic text-ink-2">what did you eat?</span></h3>
            <p className="mt-3 max-w-[300px] text-[14px] leading-relaxed text-ink-2">
              Tell me in your own words and I’ll log it. You’re {left >= 0 ? `${calText(left)} from your goal` : `${calText(-left)} past your goal`} {date === todayKey() ? "today" : "on this day"}.
            </p>
            <div className="mt-6 flex flex-col items-start gap-2">
              {SUGGESTIONS.map((s, i) => (
                <motion.button
                  key={s}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.06, type: "spring", stiffness: 300, damping: 26 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => send(s)}
                  className="glass rounded-full px-4 py-2.5 text-left text-[14px]"
                  data-testid="agent-suggestion"
                >
                  {s}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        <div className="flex flex-col gap-4 pt-2">
          {chat.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 30 }} className={m.role === "user" ? "self-end max-w-[82%]" : "max-w-[92%]"}>
              {m.role === "user" ? (
                <>
                  {m.photoId && <UserPhoto id={m.photoId} />}
                  {m.text && <div className="rounded-[22px] rounded-br-[8px] px-4 py-2.5 text-[15px] leading-snug text-[#4a2523]" style={{ background: "linear-gradient(160deg,#f8dcd6,#efc0bb)" }}>{m.text}</div>}
                </>
              ) : (
                <div className="text-[15.5px] leading-relaxed" data-testid="agent-message">
                  {m.text && <RichText text={m.text} />}
                  {m.actions?.map((r, i) => <Receipt key={i} r={r} index={i} onUndo={() => undo(m, i)} />)}
                </div>
              )}
            </motion.div>
          ))}
          <AnimatePresence>
            {streaming && (
              <motion.div key={streaming.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-[92%] text-[15.5px] leading-relaxed">
                {streaming.text ? <RichText text={streaming.text} /> : null}
                {(!streaming.text || streaming.status === "working") && (
                  <div className="flex items-center gap-2 text-[14px] text-ink-3">
                    <span className="flex gap-1">{[0, 1, 2].map((i) => <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-[var(--rose)]" animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />)}</span>
                    {streaming.status === "working" ? "Updating your day…" : "Thinking…"}
                  </div>
                )}
                {streaming.actions.map((r, i) => <Receipt key={i} r={r} index={i} />)}
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={bottom} className="h-1" />
        </div>
      </div>

      <div className="shrink-0 px-4 pt-2" style={{ paddingBottom: "calc(var(--safe-bottom) + 14px)" }}>
        <AnimatePresence>
          {photo && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-2 flex">
              <div className="relative">
                <img src={photo.url} alt="" className="h-16 w-16 rounded-2xl object-cover" />
                <button aria-label="Remove photo" onClick={() => setPhoto(null)} className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-white"><Close size={11} /></button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="glass glass-strong flex items-end gap-1.5 rounded-[26px] p-1.5">
          <Pressable aria-label="Attach photo" onClick={() => fileRef.current?.click()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2"><ImageIcon size={20} /></Pressable>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) attach(f); e.target.value = ""; }} />
          <textarea
            ref={ta}
            value={text}
            rows={1}
            onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="A bagel and a cold brew…"
            className="max-h-[120px] min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-[20px] outline-none placeholder:text-ink-3"
            data-testid="agent-input"
          />
          <motion.button
            aria-label="Send"
            onClick={() => send()}
            disabled={(!text.trim() && !photo) || !!streaming}
            animate={{ scale: text.trim() || photo ? 1 : 0.85, opacity: text.trim() || photo ? 1 : 0.4 }}
            whileTap={{ scale: 0.88 }}
            className="btn-ink grid h-10 w-10 shrink-0 place-items-center rounded-full"
            data-testid="agent-send"
          >
            <Send size={18} />
          </motion.button>
        </div>
      </div>
    </Sheet>
  );
}
