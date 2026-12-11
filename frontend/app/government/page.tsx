"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, Clock, PackageCheck, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { govApi } from "@/services/api";
import type { GovDashboardResponse } from "@/types/api";
import { formatDate, getStatusBadgeClass } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

export default function GovernmentDashboardPage() {
  const [data, setData] = useState<GovDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    govApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."))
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
        {error || "Unable to load Government Monitoring Dashboard."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#1E3A5F] to-[#122640] p-6 text-white shadow-md">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-blue-200">
              Authorized Administrative Jurisdiction
            </div>
            <h1 className="mt-1 text-2xl font-extrabold">
              {data.jurisdiction_state}
              {data.jurisdiction_district ? ` — ${data.jurisdiction_district} District` : " (Statewide)"}
            </h1>
            <p className="mt-1 text-xs text-blue-100">
              Verified (Approved) welfare figures are strictly separated from unverified
              (Pending/Rejected) submissions. Personal health data is completely isolated.
            </p>
          </div>
          <Link
            href="/government/verification"
            className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#1E3A5F] hover:bg-blue-50 sm:self-auto"
          >
            <Clock className="h-4 w-4 text-amber-600" /> Review Pending ({data.pending_activities})
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Registered NGOs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-3xl font-extrabold text-[#1E3A5F]">
              <Building2 className="h-6 w-6" />
              {data.total_registered_ngos}
            </div>
            <p className="mt-1 text-xs text-slate-600">Active within jurisdiction</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Submitted Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-[#252338]">
              {data.total_submitted_activities}
            </div>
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
              Approved Attendances
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-3xl font-extrabold text-emerald-700">
              <Users className="h-6 w-6" />
              {data.approved_participant_attendances}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Unverified submissions: {data.unverified_participant_attendances}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Approved Pads Distributed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-3xl font-extrabold text-emerald-700">
              <PackageCheck className="h-6 w-6" />
              {data.approved_sanitary_pads_distributed}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Unverified submissions: {data.unverified_sanitary_pads_distributed}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>District-Wise Activity Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            {data.district_coverage.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No district data yet"
                description="Submitted NGO activities inside your jurisdiction will populate coverage metrics."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.district_coverage}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="approved_activities" name="Approved" fill="#059669" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="pending_activities" name="Pending" fill="#D97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Outreach &amp; Verification Trends</CardTitle>
          </CardHeader>
          <CardContent>
            {data.activity_trends.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No activity trend points yet"
                description="Trends appear once activities are submitted for monitoring."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.activity_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="submitted_activities"
                      name="Submitted"
                      stroke="#1E3A5F"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="approved_activities"
                      name="Approved"
                      stroke="#059669"
                      strokeWidth={2.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activities */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Submitted Welfare Activities</CardTitle>
          <Link href="/government/monitoring" className="text-xs font-bold text-[#1E3A5F] hover:underline">
            Explore All
          </Link>
        </CardHeader>
        <CardContent>
          {data.recent_activities.length === 0 ? (
            <p className="text-sm text-slate-500">No submitted activities in jurisdiction yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3">NGO</th>
                    <th className="py-2 pr-3">District</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Participants</th>
                    <th className="py-2 pr-3">Pads</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_activities.map((a) => (
                    <tr key={a.activity_id}>
                      <td className="py-2.5 pr-3 font-semibold">{a.event_title}</td>
                      <td className="py-2.5 pr-3 text-xs">{a.ngo_name}</td>
                      <td className="py-2.5 pr-3">{a.district}</td>
                      <td className="py-2.5 pr-3">{formatDate(a.event_date)}</td>
                      <td className="py-2.5 pr-3">{a.participant_count}</td>
                      <td className="py-2.5 pr-3">{a.pads_distributed_total}</td>
                      <td className="py-2.5">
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
