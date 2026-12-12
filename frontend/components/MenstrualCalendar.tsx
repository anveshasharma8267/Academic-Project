"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Sparkles,
} from "lucide-react";
import type { CyclePredictionResponse, MenstrualCycle, SymptomLog } from "@/types/api";
import { cn } from "@/lib/utils";

interface MenstrualCalendarProps {
  cycles: MenstrualCycle[];
  symptoms?: SymptomLog[];
  prediction?: CyclePredictionResponse | null;
  onQuickLogDate?: (dateIso: string, mode: "period" | "symptom") => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function expandDateRange(startIso: string, endIso: string | null | undefined): string[] {
  const start = parseIsoDate(startIso);
  const end = endIso ? parseIsoDate(endIso) : parseIsoDate(startIso);
  const result: string[] = [];
  const current = new Date(start);
  let guard = 0;
  while (current <= end && guard < 45) {
    result.push(toIsoDate(current));
    current.setDate(current.getDate() + 1);
    guard += 1;
  }
  return result;
}

export function MenstrualCalendar({
  cycles,
  symptoms = [],
  prediction = null,
  onQuickLogDate,
}: MenstrualCalendarProps) {
  const todayIso = toIsoDate(new Date());
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  const recordedByDate = useMemo(() => {
    const map = new Map<string, MenstrualCycle>();
    for (const cycle of cycles) {
      for (const iso of expandDateRange(cycle.period_start_date, cycle.period_end_date)) {
        map.set(iso, cycle);
      }
    }
    return map;
  }, [cycles]);

  const symptomsByDate = useMemo(() => {
    const map = new Map<string, SymptomLog[]>();
    for (const s of symptoms) {
      const existing = map.get(s.recorded_date) ?? [];
      existing.push(s);
      map.set(s.recorded_date, existing);
    }
    return map;
  }, [symptoms]);

  const { predictedPeriodDays, predictedRangeDays } = useMemo(() => {
    const periodSet = new Set<string>();
    const rangeSet = new Set<string>();

    if (prediction?.estimated_next_period_date) {
      const endIso =
        prediction.estimated_period_end_date || prediction.estimated_next_period_date;
      for (const iso of expandDateRange(prediction.estimated_next_period_date, endIso)) {
        if (!recordedByDate.has(iso)) {
          periodSet.add(iso);
        }
      }
    }

    if (prediction?.estimated_range_start && prediction?.estimated_range_end) {
      for (const iso of expandDateRange(
        prediction.estimated_range_start,
        prediction.estimated_range_end
      )) {
        if (!recordedByDate.has(iso) && !periodSet.has(iso)) {
          rangeSet.add(iso);
        }
      }
    }

    return { predictedPeriodDays: periodSet, predictedRangeDays: rangeSet };
  }, [prediction, recordedByDate]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<{ iso: string; day: number } | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: toIsoDate(new Date(year, month, d)),
      day: d,
    });
  }

  const monthLabel = cursor.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const selectedRecorded = recordedByDate.get(selectedIso) ?? null;
  const selectedSymptoms = symptomsByDate.get(selectedIso) ?? [];
  const selectedIsPredictedPeriod = predictedPeriodDays.has(selectedIso);
  const selectedIsPredictedRange = predictedRangeDays.has(selectedIso);

  const jumpToPredictedMonth = () => {
    if (!prediction?.estimated_next_period_date) return;
    const target = parseIsoDate(prediction.estimated_next_period_date);
    setCursor(new Date(target.getFullYear(), target.getMonth(), 1));
    setSelectedIso(prediction.estimated_next_period_date);
  };

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold text-[#2D1635]">{monthLabel}</div>
        <div className="flex items-center gap-1.5">
          {prediction?.estimated_next_period_date ? (
            <button
              type="button"
              onClick={jumpToPredictedMonth}
              className="rounded-lg border border-[#D4959E]/50 bg-[#FDF2F6] px-2.5 py-1 text-[11px] font-semibold text-[#7046A8] transition hover:bg-[#F8E4EC]"
            >
              Next Est.
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedIso(todayIso);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-[#EDE5FA]/60 hover:text-[#7046A8]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-[#EDE5FA]/60 hover:text-[#7046A8]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-10" />;
          }

          const isToday = cell.iso === todayIso;
          const isSelected = cell.iso === selectedIso;
          const recorded = recordedByDate.get(cell.iso);
          const isPredictedPeriod = predictedPeriodDays.has(cell.iso);
          const isPredictedRange = predictedRangeDays.has(cell.iso);
          const daySymptoms = symptomsByDate.get(cell.iso) ?? [];

          let title = cell.iso;
          if (recorded) title = `${cell.iso} · Recorded (${recorded.flow_intensity})`;
          else if (isPredictedPeriod) title = `${cell.iso} · Estimated Period`;
          else if (isPredictedRange) title = `${cell.iso} · Estimated Range`;
          if (daySymptoms.length > 0) title += ` · ${daySymptoms.length} symptom(s)`;

          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => setSelectedIso(cell.iso)}
              title={title}
              aria-label={title}
              className={cn(
                "relative flex h-10 flex-col items-center justify-center rounded-xl text-xs font-semibold transition-all",
                recorded
                  ? "bg-[#7046A8] text-white shadow-sm hover:bg-[#5E3891]"
                  : isPredictedPeriod
                    ? "border-2 border-dashed border-[#D4959E] bg-[#FDF2F6] text-[#7046A8] hover:bg-[#F8E4EC]"
                    : isPredictedRange
                      ? "border border-dashed border-[#7046A8]/40 bg-[#EDE5FA]/45 text-[#2D1635] hover:bg-[#EDE5FA]"
                      : "border border-slate-100 bg-[#FFFDF9] text-[#252338] hover:border-[#D4959E]/50 hover:bg-[#FDF2F6]/60",
                isToday && "ring-2 ring-[#2D1635] ring-offset-1",
                isSelected && !isToday && "ring-2 ring-[#D4959E] ring-offset-1"
              )}
            >
              <span>{cell.day}</span>
              {daySymptoms.length > 0 ? (
                <span
                  className={cn(
                    "absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full",
                    recorded ? "bg-rose-200" : "bg-rose-500"
                  )}
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Selected Day Interactive Inspector */}
      <div className="rounded-xl border border-[#EDE5FA] bg-gradient-to-br from-[#FFFDF9] to-[#FDF2F6]/60 p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#2D1635]">
              {parseIsoDate(selectedIso).toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </span>
            {selectedIso === todayIso ? (
              <span className="rounded-full bg-[#2D1635] px-2 py-0.5 text-[10px] font-bold text-white">
                Today
              </span>
            ) : null}
            {selectedRecorded ? (
              <span className="rounded-full bg-[#7046A8] px-2 py-0.5 text-[10px] font-bold text-white">
                Recorded
              </span>
            ) : selectedIsPredictedPeriod ? (
              <span className="rounded-full border border-[#D4959E] bg-[#FDF2F6] px-2 py-0.5 text-[10px] font-bold text-[#7046A8]">
                Estimated Period
              </span>
            ) : selectedIsPredictedRange ? (
              <span className="rounded-full bg-[#EDE5FA] px-2 py-0.5 text-[10px] font-bold text-[#7046A8]">
                Estimated Range
              </span>
            ) : null}
          </div>

          {onQuickLogDate ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onQuickLogDate(selectedIso, "period")}
                className="inline-flex items-center gap-1 rounded-lg bg-[#7046A8] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#5E3891]"
              >
                <CalendarPlus className="h-3 w-3" /> Log Period
              </button>
              <button
                type="button"
                onClick={() => onQuickLogDate(selectedIso, "symptom")}
                className="inline-flex items-center gap-1 rounded-lg border border-[#7046A8]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7046A8] transition hover:bg-[#EDE5FA]/50"
              >
                <Activity className="h-3 w-3" /> Log Symptom
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-2 space-y-1.5 text-slate-600">
          {selectedRecorded ? (
            <div className="flex items-center gap-2 text-[#252338]">
              <Droplets className="h-3.5 w-3.5 text-[#7046A8]" />
              <span>
                <strong>{selectedRecorded.flow_intensity}</strong> flow · Pain{" "}
                <strong>{selectedRecorded.pain_severity}/10</strong>
                {selectedRecorded.notes ? ` · "${selectedRecorded.notes}"` : ""}
              </span>
            </div>
          ) : selectedIsPredictedPeriod ? (
            <div className="flex items-center gap-2 text-[#7046A8]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Estimated period window based on your recent cycle history.</span>
            </div>
          ) : selectedIsPredictedRange ? (
            <div className="flex items-center gap-2 text-[#7046A8]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Within your historical cycle variability range.</span>
            </div>
          ) : (
            <div className="text-slate-500">No period logged on this date.</div>
          )}

          {selectedSymptoms.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedSymptoms.map((s) => (
                <span
                  key={s.symptom_id}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  {s.symptom_name}
                  {s.symptom_status === "present" ? ` (${s.severity})` : ` (${s.symptom_status})`}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-[#7046A8]" /> Recorded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border-2 border-dashed border-[#D4959E] bg-[#FDF2F6]" />{" "}
          Estimated Period
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-dashed border-[#7046A8]/50 bg-[#EDE5FA]/60" />{" "}
          Est. Range
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" /> Symptoms
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border-2 border-[#2D1635]" /> Today
        </span>
      </div>

      <p className="text-[11px] text-slate-400">
        Predictions are estimates from your logged history and must not be used as a contraceptive
        method or medical diagnosis.
      </p>
    </div>
  );
}
