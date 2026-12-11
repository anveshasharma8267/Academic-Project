"use client";

import React from "react";
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  HelpCircle,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import type { HealthAssessment } from "@/types/api";
import { cn, formatDateTime, getConcernVisual } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AssessmentReportView({ assessment }: { assessment: HealthAssessment }) {
  const visual = getConcernVisual(assessment.overall_concern);

  return (
    <div className="space-y-5">
      {/* Overall Concern Banner */}
      <div className={cn("rounded-2xl border p-5 shadow-sm", visual.bannerClass)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className={cn("h-3 w-3 rounded-full", visual.dotClass)} />
            <h2 className="text-lg font-extrabold">{visual.label}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <Badge className="bg-white/80 text-[#252338] border-black/10">
              Status: {assessment.assessment_status}
            </Badge>
            <span>{formatDateTime(assessment.created_at)}</span>
          </div>
        </div>
        <p className="mt-2.5 text-sm font-medium leading-relaxed">{assessment.summary}</p>
        <p className="mt-1 text-xs opacity-80">{visual.description}</p>
      </div>

      {/* Warning Signs */}
      {assessment.warning_signs.length > 0 ? (
        <Card className="border-red-300 bg-red-50/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-red-900">
              <ShieldAlert className="h-5 w-5 text-red-600" /> Safety Warning Signs Detected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-red-950">
              {assessment.warning_signs.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Recommended Next Step */}
      <Card className="border-[#7046A8]/20">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-[#7046A8]" /> Recommended Medical Evaluation Step
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-slate-700">{assessment.next_step}</p>
        </CardContent>
      </Card>

      {/* Potential Conditions */}
      <div className="space-y-3">
        <h3 className="text-base font-extrabold text-[#252338]">
          Symptom Pattern Screening (Non-Diagnostic)
        </h3>
        {assessment.possible_conditions.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-slate-600">
              No specific condition match was returned based on current data or AI availability.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {assessment.possible_conditions.map((cond, idx) => (
              <Card key={`${cond.condition}-${idx}`} className="border-[#7046A8]/15">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{cond.condition}</CardTitle>
                    <Badge className="bg-[#EDE5FA] text-[#7046A8] border-[#7046A8]/20 capitalize">
                      {cond.symptom_match.replace("_", " ")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="text-slate-700 leading-relaxed">{cond.explanation}</p>
                  {cond.supporting_symptoms.length > 0 ? (
                    <div>
                      <div className="text-xs font-bold uppercase text-slate-500">
                        Supporting Symptoms
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {cond.supporting_symptoms.map((sym) => (
                          <Badge key={sym} className="bg-[#F8E4EC] text-[#252338] border-pink-200">
                            {sym}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {cond.source_ids.length > 0 ? (
                    <div className="text-[11px] text-slate-500">
                      Cited IDs: {cond.source_ids.join(", ")}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Missing Information & Limitations */}
      {assessment.missing_information.length > 0 ? (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-amber-950">
              <HelpCircle className="h-4 w-4 text-amber-700" /> Missing Information &amp;
              Limitations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm text-amber-950">
              {assessment.missing_information.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Verified Medical Sources */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#7046A8]" /> Verified Medical References
          </CardTitle>
        </CardHeader>
        <CardContent>
          {assessment.medical_sources.length === 0 ? (
            <p className="text-sm text-slate-600">No medical sources cited for this entry.</p>
          ) : (
            <ul className="space-y-2.5">
              {assessment.medical_sources.map((src) => (
                <li
                  key={src.source_id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="text-sm font-bold text-[#252338]">{src.title}</div>
                    <div className="text-xs text-slate-600">
                      {src.organization} · Version: {src.document_version} · Retrieved:{" "}
                      {src.retrieval_date}
                    </div>
                  </div>
                  <a
                    href={src.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#EDE5FA] px-3 py-1.5 text-xs font-bold text-[#7046A8] hover:bg-[#DFD0F7]"
                  >
                    Open Source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Academic Disclaimer & Metadata */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-700">{assessment.disclaimer}</p>
          <p>
            Provider: {assessment.llm_provider} ({assessment.llm_model}) · Knowledge Base:{" "}
            {assessment.knowledge_base_version}
          </p>
        </div>
      </div>
    </div>
  );
}
