"use client";

import React, { useEffect, useState } from "react";
import { History } from "lucide-react";
import { userApi } from "@/services/api";
import type { HealthAssessment } from "@/types/api";
import { cn, formatDateTime, getConcernVisual } from "@/lib/utils";
import { AssessmentReportView } from "@/components/AssessmentReportView";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

export default function AssessmentHistoryPage() {
  const [items, setItems] = useState<HealthAssessment[]>([]);
  const [selected, setSelected] = useState<HealthAssessment | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    userApi
      .listAssessments()
      .then((res) => {
        setItems(res);
        setSelected(res[0] || null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Assessment History</h1>
        <p className="text-sm text-slate-600">
          Inspect past AI-assisted screenings saved privately inside your MySQL health account.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No past assessments found"
          description="Run your first health screening on the AI Health Assessment page."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Saved Assessments ({items.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {items.map((item) => {
                const visual = getConcernVisual(item.overall_concern);
                const active = selected?.assessment_id === item.assessment_id;
                return (
                  <button
                    key={item.assessment_id}
                    type="button"
                    onClick={() => setSelected(item)}
                    className={cn(
                      "w-full rounded-xl border p-3 text-left transition",
                      active
                        ? "border-[#7046A8] bg-[#EDE5FA]/60"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge className={visual.badgeClass}>{visual.label}</Badge>
                    </div>
                    <div className="mt-1.5 text-xs font-medium text-slate-500">
                      {formatDateTime(item.created_at)}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-700">{item.summary}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            {selected ? <AssessmentReportView assessment={selected} /> : null}
          </div>
        </div>
      )}
    </div>
  );
}
