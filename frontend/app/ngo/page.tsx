"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ClipboardList, MapPin, PackageCheck, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ngoApi } from "@/services/api";
import type { NgoDashboardResponse } from "@/types/api";
import { formatDate, getStatusBadgeClass } from "@/lib/utils";
import { LeafletMap } from "@/components/LeafletMap";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

export default function NgoDashboardPage() {
  const [data, setData] = useState<NgoDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ngoApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load NGO dashboard."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
        {error || "Unable to load NGO dashboard."}
      </div>
    );
  }

  const mapMarkers = data.recent_activities
    .filter((a) => a.latitude !== null && a.longitude !== null)
    .map((a) => ({
      id: a.activity_id,
      title: a.event_title,
      subtitle: `${a.activity_type} · ${a.status}`,
      lat: a.latitude as number,
      lng: a.longitude as number,
      status: a.status,
      details: [
        `${a.city_or_village}, ${a.district} (${formatDate(a.event_date)})`,
        `Participants: ${a.participant_count} | Pads: ${a.pads_distributed_total}`,
      ],
    }));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 via-white to-emerald-50 p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
              NGO Welfare Operations
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-[#252338]">{data.ngo_name}</h1>
            <p className="mt-1 text-sm text-slate-600">
              All metrics are calculated directly from your organization&apos;s records in{" "}
              <code className="rounded bg-white px-1.5 py-0.5 text-xs">femsense_welfare</code>.
            </p>
          </div>
          <Link
            href="/ngo/create"
            className="inline-flex items-center gap-2 self-start rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#115E59] sm:self-auto"
          >
            <CalendarPlus className="h-4 w-4" /> Create Activity
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-[#0F766E]">{data.total_activities}</div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                Approved: {data.approved_activities}
              </Badge>
              <Badge className="bg-amber-100 text-amber-900 border-amber-200">
                Pending: {data.pending_activities}
              </Badge>
              <Badge className="bg-red-100 text-red-800 border-red-200">
                Rejected: {data.rejected_activities}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Attendances
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-3xl font-extrabold text-[#252338]">
              <Users className="h-6 w-6 text-[#0F766E]" />
              {data.total_participant_attendances}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Unique beneficiaries: {data.total_unique_beneficiaries}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sanitary Pads Distributed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-3xl font-extrabold text-[#059669]">
              <PackageCheck className="h-6 w-6" />
              {data.total_sanitary_pads_distributed}
            </div>
            <p className="mt-1 text-xs text-slate-600">Deduplicated distribution logs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Drafts Awaiting Submission
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-slate-700">{data.draft_activities}</div>
            <Link
              href="/ngo/activities"
              className="mt-2 inline-block text-xs font-bold text-[#0F766E] hover:underline"
            >
              Manage Submissions →
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Map & Trends */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#0F766E]" /> Activity Location Map
            </CardTitle>
          </CardHeader>
          <CardContent>
            {mapMarkers.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No geotagged activities yet"
                description="Capture GPS or manual coordinates when creating activities to view them here."
              />
            ) : (
              <LeafletMap markers={mapMarkers} heightClass="h-72" />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Activity &amp; Outreach Trends</CardTitle>
          </CardHeader>
          <CardContent>
            {data.activity_trends.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No activity trends yet"
                description="Log field activities to generate monthly outreach and pad distribution trends."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.activity_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="attendances_count" name="Attendances" fill="#0F766E" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="pads_distributed" name="Pads Distributed" fill="#059669" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activities */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Field Activities</CardTitle>
          <Link href="/ngo/activities" className="text-xs font-bold text-[#0F766E] hover:underline">
            View All Activities
          </Link>
        </CardHeader>
        <CardContent>
          {data.recent_activities.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No field activities recorded"
              description="Create your first menstrual awareness or pad distribution drive."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Event Title</th>
                    <th className="py-2.5 pr-4">Category</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">District</th>
                    <th className="py-2.5 pr-4">Participants</th>
                    <th className="py-2.5 pr-4">Pads</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_activities.map((a) => (
                    <tr key={a.activity_id}>
                      <td className="py-3 pr-4 font-semibold">{a.event_title}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">{a.activity_type}</td>
                      <td className="py-3 pr-4">{formatDate(a.event_date)}</td>
                      <td className="py-3 pr-4">{a.district}</td>
                      <td className="py-3 pr-4">{a.participant_count}</td>
                      <td className="py-3 pr-4">{a.pads_distributed_total}</td>
                      <td className="py-3">
                        <Badge className={getStatusBadgeClass(a.status)}>{a.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
