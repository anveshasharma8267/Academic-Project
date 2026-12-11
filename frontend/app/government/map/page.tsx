"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { govApi } from "@/services/api";
import type { GovActivitySummary, GovNgoSummary } from "@/types/api";
import { formatDate } from "@/lib/utils";
import { LeafletMap } from "@/components/LeafletMap";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

const ACTIVITY_TYPES = [
  "Menstrual awareness session",
  "Sanitary pad distribution",
  "Hygiene awareness workshop",
  "Community outreach programme",
  "School awareness programme",
];

export default function GovActivityMapPage() {
  const [events, setEvents] = useState<GovActivitySummary[]>([]);
  const [ngos, setNgos] = useState<GovNgoSummary[]>([]);
  const [district, setDistrict] = useState("");
  const [ngoId, setNgoId] = useState("");
  const [activityType, setActivityType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [evList, ngoList] = await Promise.all([
        govApi.listEvents({
          district: district || undefined,
          ngo_id: ngoId || undefined,
          activity_type: activityType || undefined,
          status: statusFilter || undefined,
        }),
        govApi.listNgos(),
      ]);
      setEvents(evList);
      setNgos(ngoList);
    } finally {
      setLoading(false);
    }
  }, [activityType, district, ngoId, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const markers = events
    .filter((e) => e.latitude !== null && e.longitude !== null)
    .map((e) => ({
      id: e.activity_id,
      title: e.event_title,
      subtitle: `${e.ngo_name} · ${e.status}`,
      lat: e.latitude as number,
      lng: e.longitude as number,
      status: e.status,
      details: [
        `${e.activity_type}`,
        `${e.city_or_village}, ${e.district} · ${formatDate(e.event_date)}`,
        `Participants: ${e.participant_count} | Pads: ${e.pads_distributed_total}`,
      ],
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Interactive Activity Map</h1>
        <p className="text-sm text-slate-600">
          Visualize geotagged NGO menstrual welfare activities stored in MySQL using Leaflet and
          OpenStreetMap.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            placeholder="Filter by District"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          />
          <Select value={ngoId} onChange={(e) => setNgoId(e.target.value)}>
            <option value="">All NGOs</option>
            {ngos.map((n) => (
              <option key={n.ngo_id} value={n.ngo_id}>
                {n.ngo_name}
              </option>
            ))}
          </Select>
          <Select value={activityType} onChange={(e) => setActivityType(e.target.value)}>
            <option value="">All Activity Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Approval Statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Pending</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : markers.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No geotagged activities match filters"
          description="Adjust your district, NGO, category, or status filters."
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald-600" /> Approved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-amber-600" /> Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-red-600" /> Rejected
            </span>
            <span className="ml-auto font-semibold">Showing {markers.length} pinned activity(s)</span>
          </div>
          <LeafletMap markers={markers} heightClass="h-[520px]" />
        </div>
      )}
    </div>
  );
}
