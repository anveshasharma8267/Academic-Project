"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, Search } from "lucide-react";
import { API_BASE_URL, govApi } from "@/services/api";
import type { GovActivityDetail, GovActivitySummary } from "@/types/api";
import { formatDate, formatDateTime, getStatusBadgeClass } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

function MonitoringContent() {
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const ngoParam = searchParams.get("ngo_id") || "";

  const [events, setEvents] = useState<GovActivitySummary[]>([]);
  const [selected, setSelected] = useState<GovActivityDetail | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [district, setDistrict] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await govApi.listEvents({
        status: statusFilter || undefined,
        district: district || undefined,
        search: search || undefined,
        ngo_id: ngoParam || undefined,
      });
      setEvents(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load events.", "error");
    } finally {
      setLoading(false);
    }
  }, [district, ngoParam, notify, search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const inspect = async (id: number) => {
    try {
      const d = await govApi.getEvent(id);
      setSelected(d);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Unable to load details.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Activity Monitoring</h1>
        <p className="text-sm text-slate-600">
          Review submitted NGO welfare activities, aggregate attendance, pad distributions, and
          uploaded photo evidence.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search title, NGO, village..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Input
            placeholder="Filter by District (e.g. Pune)"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Submitted Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Eye}
          title="No submitted activities found"
          description="Try broadening your filters."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {events.map((ev) => (
              <Card key={ev.activity_id}>
                <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-[#252338]">{ev.event_title}</h3>
                      <Badge className={getStatusBadgeClass(ev.status)}>{ev.status}</Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {ev.ngo_name} · {ev.activity_type} · {formatDate(ev.event_date)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {ev.city_or_village}, {ev.district} · Attendance: {ev.participant_count} ·
                      Pads: {ev.pads_distributed_total} · Photos: {ev.evidence_count}
                    </div>
                  </div>
                  <Button size="sm" variant="gov" onClick={() => void inspect(ev.activity_id)}>
                    <Eye className="h-3.5 w-3.5" /> Inspect
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-5">
            {selected ? (
              <Card className="sticky top-6">
                <CardHeader>
                  <CardTitle>{selected.event_title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <p className="text-slate-700">{selected.description}</p>
                  <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                    <div>
                      <strong>NGO:</strong> {selected.ngo_name}
                    </div>
                    <div>
                      <strong>Venue:</strong> {selected.venue}, {selected.city_or_village}
                    </div>
                    <div>
                      <strong>Coordinates:</strong>{" "}
                      {selected.latitude !== null
                        ? `${selected.latitude}, ${selected.longitude} (${selected.location_source})`
                        : "Not set"}
                    </div>
                    <div>
                      <strong>Aggregate Attendance:</strong> {selected.participant_count} (Unique:{" "}
                      {selected.unique_beneficiaries_total})
                    </div>
                    <div>
                      <strong>Pads Distributed:</strong> {selected.pads_distributed_total}
                    </div>
                  </div>

                  {selected.evidence_items.length > 0 ? (
                    <div>
                      <div className="mb-2 text-xs font-bold uppercase text-slate-500">
                        Uploaded Evidence ({selected.evidence_items.length})
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {selected.evidence_items.map((e) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={e.evidence_id}
                            src={`${API_BASE_URL}${e.download_url}`}
                            alt={e.file_name}
                            className="h-28 w-full rounded-xl border object-cover"
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <div className="mb-1.5 text-xs font-bold uppercase text-slate-500">
                      Verification History
                    </div>
                    {selected.verification_logs.length === 0 ? (
                      <p className="text-xs text-slate-500">Awaiting review.</p>
                    ) : (
                      <ul className="space-y-2 text-xs">
                        {selected.verification_logs.map((v) => (
                          <li key={v.verification_id} className="rounded-lg border p-2">
                            <div className="font-semibold">
                              {v.previous_status} → {v.updated_status} by {v.reviewer_name}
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
                  Select any submitted activity to view aggregate attendance, evidence photos, and
                  verification logs.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function GovMonitoringPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading monitoring view...</div>}>
      <MonitoringContent />
    </Suspense>
  );
}
