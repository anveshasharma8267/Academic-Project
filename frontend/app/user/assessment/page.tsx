"use client";

import React, { useEffect, useState } from "react";
import { Brain, CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { userApi, ApiError } from "@/services/api";
import type { ConsentRecord, HealthAssessment } from "@/types/api";
import { AssessmentReportView } from "@/components/AssessmentReportView";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function UserAssessmentPage() {
  const { notify } = useToast();
  const [aiConsent, setAiConsent] = useState(false);
  const [latest, setLatest] = useState<HealthAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadState = async () => {
    try {
      const [consents, assessments] = await Promise.all([
        userApi.listConsent(),
        userApi.listAssessments(),
      ]);
      const latestAi = consents.find((c: ConsentRecord) => c.consent_type === "ai_external_processing");
      setAiConsent(latestAi?.consent_status === "granted");
      setLatest(assessments[0] || null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load assessment status.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleConsent = async (granted: boolean) => {
    try {
      await userApi.updateConsent({ consent_type: "ai_external_processing", granted });
      setAiConsent(granted);
      notify(
        granted
          ? "Informed AI external processing consent granted."
          : "AI external processing consent revoked.",
        "info"
      );
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not update consent.", "error");
    }
  };

  const handleAnalyse = async () => {
    setRunning(true);
    try {
      const result = await userApi.assessRisk();
      setLatest(result);
      notify("Health screening completed and saved.", "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Assessment request failed.", "error");
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#252338]">AI Health Assessment</h1>
          <p className="text-sm text-slate-600">
            Evidence-grounded screening powered by deterministic safety rules, ChromaDB medical
            retrieval, and de-identified Gemini API analysis.
          </p>
        </div>

        <Button
          onClick={() => void handleAnalyse()}
          disabled={!aiConsent || running}
          size="lg"
        >
          {running ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" /> Analysing...
            </>
          ) : (
            <>
              <Brain className="h-4 w-4" /> Analyse My Health
            </>
          )}
        </Button>
      </div>

      {/* Informed Consent Card */}
      <Card className="border-[#7046A8]/20 bg-[#EDE5FA]/50">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-5 w-5 text-[#7046A8]" /> Informed Consent for External AI
            Processing
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed text-slate-700">
            Your name, email, and account identifier are strictly stripped before any external LLM
            call. Only de-identified symptom statuses, age group, cycle metrics, and retrieved
            medical passages are analyzed.
          </p>
          {aiConsent ? (
            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> Consent Granted
              </span>
              <Button variant="outline" size="sm" onClick={() => void toggleConsent(false)}>
                Revoke
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => void toggleConsent(true)} className="shrink-0">
              Grant AI Consent
            </Button>
          )}
        </CardContent>
      </Card>

      {latest ? (
        <AssessmentReportView assessment={latest} />
      ) : (
        <EmptyState
          icon={Brain}
          title="Ready to run your evidence-grounded assessment"
          description="Grant AI consent above and click 'Analyse My Health' to inspect symptom patterns against verified WHO, NHS, NIH/NICHD, and NICE guidelines."
        />
      )}
    </div>
  );
}
