"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import {
  AlertTriangle,
  ExternalLink,
  LogIn,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, userApi } from "@/services/api";
import type { ChatSourceRef, ChatTurn } from "@/types/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const SUGGESTED_QUESTIONS = [
  "When is my next period expected?",
  "Why are my periods irregular?",
  "What are common symptoms of PCOS?",
  "How does FemSenseAI work?",
];

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: ChatSourceRef[];
  warningSigns?: string[];
  disclaimer?: string;
  error?: boolean;
  needsLogin?: boolean;
  needsConsent?: boolean;
  retryPrompt?: string;
}

function getGuestFallbackReply(question: string): { content: string; needsLogin: boolean } {
  const q = question.toLowerCase();
  if (q.includes("next period") || q.includes("my cycle") || q.includes("history")) {
    return {
      content:
        "To calculate your **next expected period** and analyze your personal cycle history, please **Sign In** to your FemSenseAI account and log at least 2 period start dates.",
      needsLogin: true,
    };
  }
  if (q.includes("pcos") || q.includes("pcod")) {
    return {
      content:
        "**PCOS (Polycystic Ovary Syndrome)** common signs include irregular or missed periods, excess facial/body hair, acne, weight changes, and fatigue.\n\nSign in to run an evidence-grounded screening or chat with your personal cycle context.",
      needsLogin: true,
    };
  }
  if (q.includes("irregular")) {
    return {
      content:
        "Irregular periods can be linked to stress, sleep changes, nutrition, thyroid shifts, or conditions like **PCOS**. Tracking 3–6 cycles helps spot patterns early.\n\nSign in to track your dates and get personalized AI guidance.",
      needsLogin: true,
    };
  }
  if (q.includes("how") || q.includes("femsense") || q.includes("work") || q.includes("track")) {
    return {
      content:
        "**FemSenseAI** helps you:\n- **Track** period dates & daily symptoms privately\n- **Predict** your next cycle window\n- **Ask AI** for evidence-grounded menstrual health guidance\n\nClick **Sign In** below to unlock your personal assistant.",
      needsLogin: true,
    };
  }
  return {
    content:
      "I can answer general menstrual wellness questions right away, and give **personalized cycle predictions** once you sign in. Please **Sign In** below to connect to your personal FemSenseAI Assistant.",
    needsLogin: true,
  };
}

export function openFemSenseAssistant(initialPrompt?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("femsense:open-chat", { detail: { prompt: initialPrompt } })
  );
}

export function FemSenseAssistant() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [grantingConsent, setGrantingConsent] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I'm **FemSenseAI Assistant**. Ask about your next period, cycle patterns, or menstrual health.",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const sendingRef = useRef(sending);
  sendingRef.current = sending;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, open]);

  const sendMessage = useCallback(async (textToSend: string, reuseFailedId?: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sendingRef.current) return;

    const historyPayload: ChatTurn[] = messagesRef.current
      .filter((m) => m.id !== "welcome" && !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    if (reuseFailedId) {
      setMessages((prev) => prev.filter((m) => m.id !== reuseFailedId));
    } else {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: "user", content: trimmed },
      ]);
      setInput("");
    }

    setSending(true);

    try {
      const res = await userApi.chat({
        message: trimmed,
        history: historyPayload,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          sources: res.sources,
          warningSigns: res.warning_signs,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        const guestReply = getGuestFallbackReply(trimmed);
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: "assistant",
            content: guestReply.content,
            needsLogin: guestReply.needsLogin,
          },
        ]);
      } else if (err instanceof ApiError && err.status === 403) {
        const isAiConsentError =
          err.message.toLowerCase().includes("ai external processing") ||
          (err.message.toLowerCase().includes("consent") &&
            !err.message.toLowerCase().includes("guardian"));
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: isAiConsentError
              ? "Please grant **AI Processing Consent** so I can answer personalized questions."
              : err.message,
            error: true,
            needsConsent: isAiConsentError,
            retryPrompt: isAiConsentError ? trimmed : undefined,
          },
        ]);
      } else {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Could not reach FemSenseAI Assistant. Please try again.";
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: msg,
            error: true,
            retryPrompt: trimmed,
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  }, []);

  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ prompt?: string }>).detail;
      setOpen(true);
      if (detail?.prompt) {
        void sendMessageRef.current(detail.prompt);
      }
    };
    window.addEventListener("femsense:open-chat", handler);
    return () => window.removeEventListener("femsense:open-chat", handler);
  }, []);

  const handleGrantConsent = async (retryId: string, retryPrompt?: string) => {
    setGrantingConsent(true);
    try {
      await userApi.updateConsent({
        consent_type: "ai_external_processing",
        granted: true,
      });
      if (retryPrompt) {
        await sendMessage(retryPrompt, retryId);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not update consent. Please sign in and try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `ce-${Date.now()}`,
          role: "assistant",
          content: msg,
          error: true,
          needsLogin: err instanceof ApiError && err.status === 401,
        },
      ]);
    } finally {
      setGrantingConsent(false);
    }
  };

  const handleClear = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Chat cleared. Ask me about your cycle, predictions, or menstrual health.",
      },
    ]);
  };

  return (
    <>
      {/* Floating Trigger Button */}
      <AnimatePresence>
        {!open ? (
          <motion.button
            type="button"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setOpen(true)}
            aria-label="Open FemSenseAI Assistant"
            className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-full border border-pink-300/40 bg-[#0D0B10] px-4 py-3 text-sm font-bold text-pink-200 shadow-[0_0_25px_rgba(244,114,182,0.35)] transition hover:border-pink-300/70 hover:text-white"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pink-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-pink-300" />
            </span>
            <MessageCircleHeart className="h-5 w-5 text-pink-400" />
            <span className="hidden sm:inline">Ask FemSenseAI</span>
          </motion.button>
        ) : null}
      </AnimatePresence>

      {/* Expandable Chat Drawer */}
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className={cn(
              "fixed bottom-4 right-4 z-50 flex flex-col overflow-hidden rounded-3xl border border-pink-300/25 bg-[#FFFDF9] shadow-2xl shadow-black/30",
              expanded
                ? "h-[82vh] w-[calc(100vw-2rem)] sm:w-[600px]"
                : "h-[72vh] max-h-[590px] w-[calc(100vw-2rem)] sm:w-[400px]"
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-[#0D0B10] px-4 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-pink-400/15 text-pink-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold leading-tight text-pink-200">
                    FemSenseAI Assistant
                  </div>
                  <div className="text-[11px] text-pink-100/70">
                    Cycle-aware · Verified Medical Guidance
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="rounded-lg p-1.5 text-pink-200/80 hover:bg-white/10 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  title={expanded ? "Compact view" : "Expand view"}
                  aria-label={expanded ? "Compact view" : "Expand view"}
                  className="hidden rounded-lg p-1.5 text-pink-200/80 hover:bg-white/10 hover:text-white sm:inline-flex"
                >
                  {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close FemSenseAI Assistant"
                  className="rounded-lg p-1.5 text-pink-200/80 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto bg-gradient-to-b from-[#FDF2F6]/65 via-white to-[#FFFDF9] p-4"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn("flex flex-col", m.role === "user" ? "items-end" : "items-start")}
                >
                  <div
                    className={cn(
                      "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm",
                      m.role === "user"
                        ? "rounded-br-sm bg-gradient-to-br from-[#EC4899] to-[#BE185D] text-white"
                        : m.error
                          ? "rounded-bl-sm border border-red-200 bg-red-50 text-red-900"
                          : "rounded-bl-sm border border-pink-200/60 bg-white text-[#252338]"
                    )}
                  >
                    {m.warningSigns && m.warningSigns.length > 0 ? (
                      <div className="mb-2 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-2 text-xs font-medium text-red-900">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        <span>{m.warningSigns[0]}</span>
                      </div>
                    ) : null}

                    <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0.5 text-inherit">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>

                    {m.sources && m.sources.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                        {m.sources.slice(0, 3).map((src) => (
                          <a
                            key={src.source_id}
                            href={src.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-semibold text-pink-800 hover:bg-pink-100"
                          >
                            {src.organization} <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ))}
                      </div>
                    ) : null}

                    {m.needsLogin ? (
                      <div className="mt-2.5">
                        <Link
                          href="/auth/login?portal=USER"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D0B10] px-3 py-1.5 text-xs font-semibold text-pink-200 transition hover:bg-black"
                        >
                          <LogIn className="h-3.5 w-3.5" /> Sign In for Personal AI
                        </Link>
                      </div>
                    ) : null}

                    {m.error && (m.needsConsent || m.retryPrompt) ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {m.needsConsent ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={grantingConsent}
                            onClick={() => void handleGrantConsent(m.id, m.retryPrompt)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {grantingConsent ? "Granting..." : "Grant AI Consent"}
                          </Button>
                        ) : m.retryPrompt ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void sendMessage(m.retryPrompt!, m.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Retry
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}

              {sending ? (
                <div className="flex items-start">
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-pink-200/60 bg-white px-4 py-3 shadow-sm">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-pink-400" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-pink-500 [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-pink-300 [animation-delay:300ms]" />
                  </div>
                </div>
              ) : null}
            </div>

            {/* Suggested Prompts */}
            <div className="flex gap-1.5 overflow-x-auto border-t border-pink-100 bg-[#FDF2F6]/80 px-3 py-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(q)}
                  className="shrink-0 rounded-full border border-pink-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#252338] transition hover:border-pink-400 hover:bg-pink-50 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Input Composer */}
            <div className="border-t border-slate-200 bg-white p-3">
              <div className="flex items-end gap-2">
                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(input);
                    }
                  }}
                  placeholder="Ask about your cycle or symptoms..."
                  className="max-h-28 flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#252338] placeholder:text-slate-400 focus:border-pink-400 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!input.trim() || sending}
                  onClick={() => void sendMessage(input)}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#BE185D] text-white shadow-sm transition hover:opacity-95 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-500">
                <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                <span>Informational only — not a medical diagnosis.</span>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
