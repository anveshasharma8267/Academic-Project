"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Eye, Pencil, Search, Send } from "lucide-react";
import { ngoApi, ApiError } from "@/services/api";
import type { NgoActivity, NgoActivityDetail } from "@/types/api";
import { formatDate, formatDateTime, getStatusBadgeClass } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function NgoActivitiesPage() {
  const { notify } = useToast();
  const [activities, setActivities] = useState<NgoActivity[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<NgoActivityDetail | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const list = await ngoApi.listEvents({
        status: statusFilter || undefined,
        search: search || undefined,
      });
      setActivities(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load activities.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify, search, statusFilter]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  const openDetail = async (id: number) => {
    try {
      const detail = await ngoApi.getEvent(id);
      setSelectedDetail(detail);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load activity details.", "error");
    }
  };

  const handleSubmit = async (id: number) => {
    try {
      await ngoApi.submitEvent(id);
      notify("Activity submitted for government verification.", "success");
      await loadActivities();
      if (selectedDetail?.activity_id === id) {
        await openDetail(id);
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not submit activity.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#252338]">My Activities</h1>
          <p className="text-sm text-slate-600">
            Track drafts, pending submissions, approved events, and rejection remarks. Only DRAFT or
            REJECTED activities can be edited and resubmitted.
          </p>
        </div>
        <Link
          href="/ngo/create"
          className="self-start rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-bold text-white hover:bg-[#115E59]"
        >
          + New Activity
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search title, district, or village..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            className="w-44"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No activities match your filter"
          description="Create a new welfare activity or clear your search/status filters."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {activities.map((act) => (
              <Card key={act.activity_id}>
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#252338]">{act.event_title}</h3>
                      <div className="mt-0.5 text-xs text-slate-600">
                        {act.activity_type} · {formatDate(act.event_date)} · {act.city_or_village},{" "}
                        {act.district}
                      </div>
                    </div>
                    <Badge className={getStatusBadgeClass(act.status)}>{act.status}</Badge>
                  </div>

                  {act.rejection_reason ? (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                      <strong>Rejection Reason:</strong> {act.rejection_reason}
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-700">
                    <span>
                      <strong>Participants:</strong> {act.participant_count}
                    </span>
                    <span>
                      <strong>Pads:</strong> {act.pads_distributed_total}
                    </span>
                    <span>
                      <strong>Evidence Photos:</strong> {act.evidence_count}
                    </span>
                    <span>
                      <strong>Coords:</strong>{" "}
                      {act.latitude !== null ? `${act.latitude}, ${act.longitude}` : "Missing"}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => void openDetail(act.activity_id)}>
                      <Eye className="h-3.5 w-3.5" /> Inspect
                    </Button>
                    {act.status === "DRAFT" || act.status === "REJECTED" ? (
                      <>
                        <Link
                          href={`/ngo/create?edit=${act.activity_id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Link>
                        <Button
                          size="sm"
                          variant="ngo"
                          onClick={() => void handleSubmit(act.activity_id)}
                        >
                          <Send className="h-3.5 w-3.5" /> Submit
                        </Button>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-5">
            {selectedDetail ? (
              <Card className="sticky top-6">
                <CardHeader>
                  <CardTitle>{selectedDetail.event_title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <p className="text-slate-700">{selectedDetail.description}</p>
                  <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                    <div>
                      <strong>Venue:</strong> {selectedDetail.venue}, {selectedDetail.city_or_village}
                    </div>
                    <div>
                      <strong>Location Source:</strong> {selectedDetail.location_source}
                    </div>
                    <div>
                      <strong>Unique Beneficiaries:</strong>{" "}
                      {selectedDetail.unique_beneficiaries_total}
                    </div>
                    <div>
                      <strong>Submitted At:</strong> {formatDateTime(selectedDetail.submitted_at)}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-xs font-bold uppercase text-slate-500">
                      Verification History ({selectedDetail.verification_logs.length})
                    </div>
                    {selectedDetail.verification_logs.length === 0 ? (
                      <p className="text-xs text-slate-500">No government review logs yet.</p>
                    ) : (
                      <ul className="space-y-2 text-xs">
                        {selectedDetail.verification_logs.map((v) => (
                          <li key={v.verification_id} className="rounded-lg border border-slate-200 p-2.5">
                            <div className="font-semibold">
                              {v.previous_status} → {v.updated_status}
                            </div>
                            {v.remarks ? <div className="text-slate-600">{v.remarks}</div> : null}
                            <div className="text-[11px] text-slate-400">
                              {formatDateTime(v.verified_at)}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-6 text-sm text-slate-500">
                  Select any activity card and click <strong>Inspect</strong> to view full audit
                  logs and records.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
