"use client";
// Floating AI assistant. The conversation lives only in this browser tab;
// each message is answered by POST /api/chat (Gemini, server-side key).
import { useEffect, useRef, useState } from "react";
import { api } from "./ui";

type Msg = { role: "user" | "assistant"; text: string };

const SUGGESTIONS: Record<string, string[]> = {
  student: ["Which topics should I revise first?", "Explain 3NF with a simple example", "Which assessments do I still have to take?"],
  instructor: ["Which topics is my class weakest in?", "How do I generate questions from a PDF?", "Suggest a revision activity for my weakest topic"],
  admin: ["Give me a summary of the platform", "How do I enrol students in a course?", "Which course has the lowest average?"],
};

export default function ChatWidget({ role, name }: { role: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // keep the newest message in view
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy, open]);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const next: Msg[] = [...messages, { role: "user", text: question }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const r = await api("/api/chat", { json: { messages: next } });
      setMessages([...next, { role: "assistant", text: r.reply }]);
    } catch (e) {
      setMessages([...next, { role: "assistant", text: (e as Error).message }]);
    }
    setBusy(false);
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Learn with me assistant"
          className="pop-in fixed inset-x-3 bottom-20 z-40 flex max-h-[min(34rem,calc(100vh-7rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20 sm:inset-x-auto sm:right-6 sm:w-[24rem]"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.3L20.500 10.500l-6.300 2.200L12 19l-2.200-6.300L3.500 10.500l6.300-2.200z" /></svg>
              </span>
              <div>
                <p className="text-sm font-semibold leading-tight">Learn with me Assistant</p>
                <p className="text-[11px] leading-tight text-indigo-100">AI helper · answers may contain mistakes</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button onClick={() => setMessages([])} className="rounded-md px-2 py-1 text-xs font-medium text-indigo-100 hover:bg-white/15">Clear</button>
              )}
              <button onClick={() => setOpen(false)} aria-label="Close assistant" className="rounded-md p-1 hover:bg-white/15">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-3 py-4" aria-live="polite">
            {messages.length === 0 && (
              <div className="px-1">
                <p className="text-sm font-medium text-slate-900">Hi{name ? ` ${name.split(" ")[0]}` : ""}, how can I help?</p>
                <p className="mt-1 text-xs text-slate-500">
                  {role === "student"
                    ? "Ask about your courses, your results, or any concept you are studying."
                    : "Ask about your data on the platform or how to do something."}
                </p>
                <div className="mt-3 space-y-1.5">
                  {SUGGESTIONS[role].map((s) => (
                    <button key={s} onClick={() => send(s)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 hover:border-indigo-300 hover:bg-indigo-50">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={
                    "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed " +
                    (m.role === "user" ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800")
                  }
                >
                  {m.text}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="flex gap-1 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3" aria-label="Assistant is typing">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            className="flex items-end gap-2 border-t border-slate-200 bg-white p-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Type your question"
              aria-label="Message"
              className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close assistant" : "Open AI assistant"}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 p-3.5 text-white shadow-lg shadow-indigo-600/30 transition-transform hover:scale-105 sm:right-6"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.800 7L4 20l1.100-4.400A8 8 0 1 1 21 12z" /><path d="M9 11h.01M12 11h.01M15 11h.01" /></svg>
        )}
      </button>
    </>
  );
}
