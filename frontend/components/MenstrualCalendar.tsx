"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MenstrualCycle } from "@/types/api";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MenstrualCalendar({ cycles }: { cycles: MenstrualCycle[] }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const periodDaysMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of cycles) {
      const start = new Date(`${c.period_start_date}T00:00:00`);
      const end = c.period_end_date
        ? new Date(`${c.period_end_date}T00:00:00`)
        : new Date(`${c.period_start_date}T00:00:00`);
      const cur = new Date(start);
      let guard = 0;
      while (cur <= end && guard < 45) {
        const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
        map.set(key, c.flow_intensity);
        cur.setDate(cur.getDate() + 1);
        guard += 1;
      }
    }
    return map;
  }, [cycles]);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-bold text-[#252338]">{monthLabel}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-[#EDE5FA]/60"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-[#EDE5FA]/60"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} className="h-9" />;
          const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const flow = periodDaysMap.get(key);
          return (
            <div
              key={key}
              title={flow ? `${key}: ${flow} flow` : key}
              className={cn(
                "flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors",
                !flow && "bg-slate-50 text-slate-700",
                flow === "Light" && "bg-[#F8E4EC] text-[#7046A8] ring-1 ring-[#7046A8]/25",
                flow === "Moderate" && "bg-[#D9B8F3] text-[#252338] ring-1 ring-[#7046A8]/40",
                flow === "Heavy" && "bg-[#7046A8] text-white"
              )}
            >
              {day}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-[#F8E4EC] ring-1 ring-[#7046A8]/25" /> Light
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-[#D9B8F3]" /> Moderate
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-[#7046A8]" /> Heavy
        </span>
      </div>
    </div>
  );
}
