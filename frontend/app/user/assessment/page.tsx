"use client";

import React, { useEffect } from "react";
import { MessageCircleHeart, Sparkles } from "lucide-react";
import { openFemSenseAssistant } from "@/components/FemSenseAssistant";

export default function UserAssessmentPage() {
  useEffect(() => {
    openFemSenseAssistant();
  }, []);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-pink-200/20 bg-[#050507] p-8 text-center text-white shadow-[0_0_45px_rgba(244,114,182,0.12)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-400/15 text-pink-300">
          <Sparkles className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-pink-200">
          FemSenseAI Assistant
        </h1>
        <p className="mt-2 text-sm text-pink-100/70">
          Ask about your next period, cycle patterns, or symptoms.
        </p>
        <button
          type="button"
          onClick={() => openFemSenseAssistant()}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#FBCFE8] px-6 py-3 text-sm font-bold text-[#050507] shadow-[0_0_24px_rgba(249,168,212,0.35)] transition hover:bg-pink-200"
        >
          <MessageCircleHeart className="h-4 w-4" /> Open Chatbot
        </button>
      </div>
    </div>
  );
}
