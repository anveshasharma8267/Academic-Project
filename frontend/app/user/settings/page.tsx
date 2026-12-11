"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Trash2 } from "lucide-react";
import { userApi, ApiError } from "@/services/api";
import type { ConsentRecord } from "@/types/api";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function UserSettingsPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  const loadConsents = async () => {
    try {
      const list = await userApi.listConsent();
      setConsents(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConsents();
  }, []);

  const handleConsent = async (consentType: string, granted: boolean) => {
    try {
      await userApi.updateConsent({ consent_type: consentType, granted });
      notify("Consent preference updated.", "success");
      await loadConsents();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to update consent.", "error");
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    try {
      await userApi.deleteAccount({ confirm_email: confirmEmail, password });
      notify("Your account and all personal health data have been permanently deleted.", "info");
      router.replace("/");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Account deletion failed.", "error");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Skeleton className="h-80 w-full" />;

  const latestStatus = (type: string) =>
    consents.find((c) => c.consent_type === type)?.consent_status || "not_set";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Privacy &amp; Account Settings</h1>
        <p className="text-sm text-slate-600">
          Control informed consent for AI screening and manage permanent personal data deletion.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#7046A8]" /> Consent Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            {
              type: "ai_external_processing",
              title: "AI External Processing (De-identified Gemini Analysis)",
              desc: "Required to send de-identified cycle and symptom summaries to the configured LLM.",
            },
            {
              type: "health_data_storage",
              title: "Private Health Data Storage",
              desc: "Allows storing profile, cycles, symptoms, and assessments inside femsense_health.",
            },
          ].map((item) => {
            const current = latestStatus(item.type);
            return (
              <div
                key={item.type}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="font-bold text-[#252338]">{item.title}</div>
                  <p className="text-xs text-slate-600">{item.desc}</p>
                  <Badge className="mt-2 bg-slate-100 text-slate-800 border-slate-300">
                    Current: {current}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleConsent(item.type, true)}
                  >
                    Grant
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleConsent(item.type, false)}
                  >
                    Revoke
                  </Button>
                </div>
              </div>
            );
          })}

          {consents.length > 0 ? (
            <div className="pt-2">
              <div className="mb-2 text-xs font-bold uppercase text-slate-500">
                Consent Audit History
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {consents.slice(0, 8).map((c) => (
                  <li key={c.consent_id} className="flex justify-between border-b border-slate-100 py-1">
                    <span>
                      <strong>{c.consent_type}</strong> → {c.consent_status} (v{c.consent_version})
                    </span>
                    <span>{formatDateTime(c.revoked_at || c.granted_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-red-300">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-700">
            <Trash2 className="h-5 w-5" /> Permanently Delete Personal Account &amp; Data
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-slate-600">
            This permanently erases your profile, menstrual cycles, symptom logs, assessments,
            consents, and sessions from <code className="font-semibold">femsense_health</code>.
            This action cannot be undone.
          </p>
          <form onSubmit={handleDeleteAccount} className="grid max-w-md gap-3">
            <div>
              <Label htmlFor="del_email">Confirm Email</Label>
              <Input
                id="del_email"
                type="email"
                required
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="del_pwd">Confirm Password</Label>
              <Input
                id="del_pwd"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" variant="danger" disabled={deleting}>
              {deleting ? "Deleting Account..." : "Delete Account & All Health Data"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
