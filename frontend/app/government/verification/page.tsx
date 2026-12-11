"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CheckSquare, XCircle } from "lucide-react";
import { API_BASE_URL, govApi, ApiError } from "@/services/api";
import type { GovActivityDetail, GovActivitySummary } from "@/types/api";
import { formatDate } from "@/lib/utils";
import { LeafletMap } from "@/components/LeafletMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function GovPendingVerificationPage() {
  const { notify } = useToast();
  const [pending, setPending] = useState<GovActivitySummary[]>([]);
  const [detail, setDetail] = useState<GovActivityDetail | null>(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadPending = useCallback(async () => {
    setLoading(true);
    try {
      const list = await govApi.listEvents({ status: "PENDING" });
      setPending(list);
      if (list[0]) {
        const d = await govApi.getEvent(list[0].activity_id);
        setDetail(d);
      } else {
        setDetail(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const selectItem = async (id: number) => {
    const d = await govApi.getEvent(id);
    setDetail(d);
    setRemarks("");
  };

  const handleDecision = async (decision: "APPROVED" | "REJECTED") => {
    if (!detail) return;
    if (decision === "REJECTED" && remarks.trim().length < 5) {
      notify("Provide a rejection reason (at least 5 characters).", "error");
      return;
    }
    setSubmitting(true);
    try {
      await govApi.updateStatus(detail.activity_id, {
        status: decision,
        remarks: remarks.trim() || undefined,
      });
      notify(
        decision === "APPROVED"
          ? "Activity approved and verification logged."
          : "Activity rejected with remarks recorded.",
        "success"
      );
      setRemarks("");
      await loadPending();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Verification action failed.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Pending Verification Queue</h1>
        <p className="text-sm text-slate-600">
          Inspect geotags, evidence photos, and aggregate metrics before transactionally approving
          or rejecting NGO submissions.
        </p>
      </div>

      {pending.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No pending submissions"
          description="All submitted activities in your jurisdiction have been reviewed."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>Pending Queue ({pending.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {pending.map((item) => (
                <button
                  key={item.activity_id}
                  type="button"
                  onClick={() => void selectItem(item.activity_id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    detail?.activity_id === item.activity_id
                      ? "border-[#1E3A5F] bg-blue-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-bold text-sm text-[#252338]">{item.event_title}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.ngo_name}</div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {item.district} · {formatDate(item.event_date)}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            {detail ? (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">{detail.event_title}</CardTitle>
                    <p className="text-xs text-slate-600">
                      {detail.ngo_name} · {detail.activity_type}
                    </p>
                  </div>
                  <Badge className="bg-amber-100 text-amber-900 border-amber-300">
                    {detail.status}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-5 text-sm">
                  <p className="text-slate-700">{detail.description}</p>

                  <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
                    <div>
                      <div className="text-slate-500">Location</div>
                      <div className="font-semibold">
                        {detail.venue}, {detail.city_or_village}, {detail.district}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Aggregate Participants</div>
                      <div className="text-base font-extrabold">{detail.participant_count}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Sanitary Pads Distributed</div>
                      <div className="text-base font-extrabold">{detail.pads_distributed_total}</div>
                    </div>
                  </div>

                  {detail.latitude !== null && detail.longitude !== null ? (
                    <div>
                      <div className="mb-2 text-xs font-bold uppercase text-slate-500">
                        Geotagged Location ({detail.location_source})
                      </div>
                      <LeafletMap
                        markers={[
                          {
                            id: detail.activity_id,
                            title: detail.event_title,
                            subtitle: detail.ngo_name,
                            lat: detail.latitude,
                            lng: detail.longitude,
                            status: detail.status,
                          },
                        ]}
                        heightClass="h-56"
                      />
                    </div>
                  ) : null}

                  <div>
                    <div className="mb-2 text-xs font-bold uppercase text-slate-500">
                      Uploaded Field Evidence ({detail.evidence_items.length})
                    </div>
                    {detail.evidence_items.length === 0 ? (
                      <p className="text-xs text-slate-500">No photographs attached.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {detail.evidence_items.map((e) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={e.evidence_id}
                            src={`${API_BASE_URL}${e.download_url}`}
                            alt={e.file_name}
                            className="h-32 w-full rounded-xl border object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div>
                      <Label htmlFor="gov_remarks">
                        Reviewer Remarks (Required if rejecting)
                      </Label>
                      <Textarea
                        id="gov_remarks"
                        placeholder="Add verification notes or specific rejection reasons..."
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        type="button"
                        variant="ngo"
                        disabled={submitting}
                        onClick={() => void handleDecision("APPROVED")}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Approve Activity
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        disabled={submitting}
                        onClick={() => void handleDecision("REJECTED")}
                      >
                        <XCircle className="h-4 w-4" /> Reject Activity
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
