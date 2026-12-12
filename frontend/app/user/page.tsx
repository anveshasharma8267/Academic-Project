"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Brain,
  CalendarDays,
  HeartPulse,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { userApi } from "@/services/api";
import type { UserDashboardResponse } from "@/types/api";
import { cn, formatDate, getConcernVisual } from "@/lib/utils";
import { MenstrualCalendar } from "@/components/MenstrualCalendar";
import { AnimatedButterflyHero } from "@/components/AnimatedButterflyHero";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

export default function UserDashboardPage() {
  const [data, setData] = useState<UserDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    userApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
        {error || "Unable to load your dashboard."}
      </div>
    );
  }

  const concernVisual = data.latest_assessment
    ? getConcernVisual(data.latest_assessment.overall_concern)
    : null;

  return (
    <div className="space-y-6">
      {/* Welcome Banner with Enhanced Soft-Pink Butterfly */}
      <div className="overflow-hidden rounded-3xl border border-pink-200/20 bg-[#050507] p-6 text-white shadow-[0_0_40px_rgba(244,114,182,0.12)]">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="text-xs font-bold uppercase tracking-widest text-pink-300/80">
              FemSenseAI · Personal Wellness
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold text-pink-200 sm:text-3xl">
              Welcome back, {data.full_name}
            </h1>
            <p className="mt-1.5 text-sm text-pink-100/70">
              Track your cycles, log symptoms, and get personalized AI insights.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href="/user/cycles"
                className="rounded-xl border border-pink-200/25 bg-white/5 px-4 py-2 text-sm font-semibold text-pink-100 transition hover:bg-white/10"
              >
                + Log Period
              </Link>
              <Link
                href="/user/symptoms"
                className="rounded-xl border border-pink-200/25 bg-white/5 px-4 py-2 text-sm font-semibold text-pink-100 transition hover:bg-white/10"
              >
                + Log Symptoms
              </Link>
              <Link
                href="/user/assessment"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBCFE8] px-4 py-2 text-sm font-bold text-[#050507] shadow-[0_0_18px_rgba(249,168,212,0.3)] transition hover:bg-pink-200"
              >
                <Brain className="h-4 w-4" /> Analyse My Health
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5">
            <AnimatedButterflyHero compact />
          </div>
        </div>
      </div>

      {!data.has_profile ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-sm text-amber-950">
            <UserRound className="h-5 w-5 shrink-0 text-amber-700" />
            <span>
              Complete your <strong>Health Profile</strong> so BMI, clinical context, and AI health
              screenings reflect your baseline accurately.
            </span>
          </div>
          <Link
            href="/user/profile"
            className="inline-flex items-center gap-1 self-start rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800 sm:self-auto"
          >
            Complete Profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {/* Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Last Period Start
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-[#252338]">
              {formatDate(data.last_period_date)}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {data.total_cycles_logged} cycle record(s) logged
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Avg Cycle Length
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-[#7046A8]">
              {data.average_cycle_length_days !== null
                ? `${data.average_cycle_length_days} days`
                : "Insufficient history"}
            </div>
            <p className="mt-1 text-xs text-slate-600">Calculated from consecutive start dates</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Avg Bleeding Duration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-[#252338]">
              {data.average_bleeding_duration_days !== null
                ? `${data.average_bleeding_duration_days} days`
                : "Not available"}
            </div>
            <p className="mt-1 text-xs text-slate-600">Derived from start &amp; end dates</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Cycle Regularity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge
              className={cn(
                "text-xs capitalize",
                data.cycle_regularity === "regular" && "bg-emerald-100 text-emerald-800 border-emerald-300",
                data.cycle_regularity === "irregular" && "bg-amber-100 text-amber-900 border-amber-300",
                data.cycle_regularity === "insufficient_data" && "bg-slate-100 text-slate-700 border-slate-300"
              )}
            >
              {data.cycle_regularity.replace("_", " ")}
            </Badge>
            <p className="mt-2 text-xs text-slate-600">{data.cycle_regularity_note}</p>
          </CardContent>
        </Card>
      </div>

      {/* Calendar & Cycle Trends */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#7046A8]" /> Menstrual Calendar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <MenstrualCalendar cycles={data.recent_cycles} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-[#7046A8]" /> Historical Cycle &amp; Bleeding Trends
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.cycle_trends.length < 2 ? (
              <EmptyState
                icon={CalendarDays}
                title="Need more cycle history for trends"
                description="Log at least two menstrual cycles to visualize cycle length and bleeding duration trends."
                action={
                  <Link
                    href="/user/cycles"
                    className="rounded-xl bg-[#7046A8] px-4 py-2 text-xs font-bold text-white"
                  >
                    Log Menstrual Cycle
                  </Link>
                }
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.cycle_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="period_start_date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="cycle_length_days"
                      name="Cycle Length (days)"
                      stroke="#7046A8"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="bleeding_duration_days"
                      name="Bleeding Days"
                      stroke="#EC4899"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Symptoms & Latest AI Assessment */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#7046A8]" /> Recent Symptoms
            </CardTitle>
            <Link href="/user/symptoms" className="text-xs font-bold text-[#7046A8] hover:underline">
              Manage All
            </Link>
          </CardHeader>
          <CardContent>
            {data.recent_symptoms.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No symptoms logged yet"
                description="Record present, absent, or unknown symptoms to track patterns and support AI screening."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recent_symptoms.map((s) => (
                  <li key={s.symptom_id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-[#252338]">{s.symptom_name}</div>
                      <div className="text-xs text-slate-500">
                        {formatDate(s.recorded_date)} {s.duration ? `· ${s.duration}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        className={cn(
                          s.symptom_status === "present" && "bg-[#F8E4EC] text-[#7046A8] border-[#7046A8]/25",
                          s.symptom_status === "absent" && "bg-slate-100 text-slate-700 border-slate-300",
                          s.symptom_status === "unknown" && "bg-amber-50 text-amber-800 border-amber-200"
                        )}
                      >
                        {s.symptom_status} {s.symptom_status === "present" ? `(${s.severity})` : ""}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-[#7046A8]" /> Latest AI Health Assessment
            </CardTitle>
            <Link href="/user/history" className="text-xs font-bold text-[#7046A8] hover:underline">
              View History
            </Link>
          </CardHeader>
          <CardContent>
            {!data.latest_assessment || !concernVisual ? (
              <EmptyState
                icon={Brain}
                title="No AI assessment run yet"
                description="Run an evidence-grounded RAG screening using your logged menstrual history and symptoms."
                action={
                  <Link
                    href="/user/assessment"
                    className="rounded-xl bg-[#7046A8] px-4 py-2 text-xs font-bold text-white"
                  >
                    Go to AI Assessment
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                <div className={cn("rounded-xl border p-3.5", concernVisual.bannerClass)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-extrabold">
                      <span className={cn("h-2.5 w-2.5 rounded-full", concernVisual.dotClass)} />
                      {concernVisual.label}
                    </span>
                    <span className="text-[11px] opacity-80">
                      {formatDate(data.latest_assessment.created_at)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed">{data.latest_assessment.summary}</p>
                </div>

                {data.latest_assessment.warning_signs.length > 0 ? (
                  <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{data.latest_assessment.warning_signs[0]}</span>
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Sources cited: {data.latest_assessment.medical_sources.length}
                  </span>
                  <Link
                    href="/user/assessment"
                    className="font-bold text-[#7046A8] hover:underline"
                  >
                    Open Full Assessment →
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
