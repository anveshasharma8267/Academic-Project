"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  CalendarHeart,
  HeartHandshake,
  MessageCircleHeart,
  UserRoundCheck,
} from "lucide-react";
import { AnimatedButterflyHero } from "@/components/AnimatedButterflyHero";
import { FemSenseAssistant, openFemSenseAssistant } from "@/components/FemSenseAssistant";

const PORTALS = [
  {
    title: "Personal Health",
    desc: "Cycle predictions, symptom logs & AI chat.",
    href: "/auth/register",
    loginHref: "/portal?portal=USER",
    cta: "Get Started",
    icon: UserRoundCheck,
  },
  {
    title: "NGO Portal",
    desc: "Hygiene drives, pad distribution & evidence.",
    href: "/portal?portal=NGO",
    cta: "NGO Sign In",
    icon: HeartHandshake,
  },
  {
    title: "Government",
    desc: "District maps, verification & impact reports.",
    href: "/portal?portal=GOVERNMENT",
    cta: "Official Sign In",
    icon: Building2,
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#050507] text-white selection:bg-pink-300/30 selection:text-pink-100">
      {/* Minimal Navbar */}
      <header className="sticky top-0 z-30 border-b border-pink-200/10 bg-[#050507]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#F9A8D4] to-[#EC4899] text-xs font-extrabold text-[#050507] shadow-[0_0_15px_rgba(244,114,182,0.45)]">
              FS
            </span>
            <span className="text-base font-extrabold tracking-tight text-[#F9A8D4]">
              FemSenseAI
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-semibold uppercase tracking-wider text-pink-100/70 sm:flex">
            <Link href="/portal" className="transition hover:text-pink-200">
              Portal
            </Link>
            <button
              type="button"
              onClick={() => openFemSenseAssistant()}
              className="transition hover:text-pink-200"
            >
              AI Assistant
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/portal"
              className="rounded-full border border-pink-200/20 px-4 py-1.5 text-xs font-semibold text-pink-100 transition hover:border-pink-300/50 hover:bg-white/5 sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              className="rounded-full bg-[#FBCFE8] px-4 py-1.5 text-xs font-bold text-[#050507] shadow-[0_0_18px_rgba(251,207,232,0.35)] transition hover:bg-pink-200 sm:text-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Black-Frame Hero with Pink FemSenseAI & Glowing Soft-Pink Butterfly */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="relative overflow-hidden rounded-[28px] border border-pink-200/15 bg-[#050507] p-6 shadow-[0_0_70px_rgba(244,114,182,0.08)] sm:p-10 lg:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-6"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-pink-200/75">
                <CalendarHeart className="h-3.5 w-3.5 text-pink-300" /> Menstrual Wellness AI
              </span>

              <h1 className="mt-4 bg-gradient-to-r from-[#FCE7F3] via-[#F9A8D4] to-[#F472B6] bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-5xl lg:text-6xl">
                FemSenseAI
              </h1>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-pink-100/75 sm:text-base">
                Track your cycle, predict periods, and get calm AI-guided clarity — private, simple, and built for you.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/auth/register"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#FBCFE8] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#050507] shadow-[0_0_24px_rgba(249,168,212,0.35)] transition hover:bg-pink-200 sm:text-sm"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => openFemSenseAssistant()}
                  className="inline-flex items-center gap-2 rounded-2xl border border-pink-200/25 bg-white/5 px-5 py-3 text-xs font-semibold text-pink-100 transition hover:border-pink-300/50 hover:bg-white/10 sm:text-sm"
                >
                  <MessageCircleHeart className="h-4 w-4 text-pink-300" /> Ask AI
                </button>
              </div>
            </motion.div>

            <div className="lg:col-span-6">
              <AnimatedButterflyHero />
            </div>
          </div>
        </section>

        {/* Compact Essential Portals */}
        <section id="portals" className="mt-10 grid gap-4 md:grid-cols-3">
          {PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <div
                key={portal.title}
                className="flex flex-col justify-between rounded-2xl border border-pink-200/15 bg-[#0C0A0F] p-5 transition hover:border-pink-300/35"
              >
                <div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-300/10 text-pink-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="mt-3 text-base font-bold text-pink-100">{portal.title}</h2>
                  <p className="mt-1 text-xs text-pink-100/65">{portal.desc}</p>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <Link
                    href={portal.href}
                    className="flex-1 rounded-xl bg-pink-300/15 py-2 text-center text-xs font-bold text-pink-200 transition hover:bg-pink-300/25"
                  >
                    {portal.cta}
                  </Link>
                  {"loginHref" in portal && portal.loginHref ? (
                    <Link
                      href={portal.loginHref}
                      className="rounded-xl border border-pink-200/15 px-3.5 py-2 text-xs font-semibold text-pink-100/80 transition hover:border-pink-300/40 hover:text-white"
                    >
                      Login
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="mt-10 border-t border-pink-200/10 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-pink-100/50 sm:flex-row sm:px-6">
          <span>
            <strong className="text-pink-200">FemSenseAI</strong> · Educational Menstrual Health &amp; Welfare Platform
          </span>
          <div className="flex gap-4">
            <Link href="/auth/login" className="hover:text-pink-200">
              Sign In
            </Link>
            <Link href="/auth/register" className="hover:text-pink-200">
              Register
            </Link>
          </div>
        </div>
      </footer>

      <FemSenseAssistant />
    </div>
  );
}
