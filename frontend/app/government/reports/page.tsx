"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { govApi } from "@/services/api";
import type { GovNgoSummary, GovReportResponse } from "@/types/api";
import { formatDate, getStatusBadgeClass } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

const PIE_COLORS = ["#1E3A5F", "#0F766E", "#7046A8", "#D97706", "#059669"];
const ACTIVITY_TYPES = [
  "Menstrual awareness session",
  "Sanitary pad distribution",
  "Hygiene awareness workshop",
  "Community outreach programme",
  "School awareness programme",
];

export default function GovReportsPage() {
  const { notify } = useToast();
  const [report, setReport] = useState<GovReportResponse | null>(null);
  const [exporting, setExporting] = useState(false);
  const [ngos, setNgos] = useState<GovNgoSummary[]>([]);
  const [granularity, setGranularity] = useState("daily");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [district, setDistrict] = useState("");
  const [ngoId, setNgoId] = useState("");
  const [activityType, setActivityType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const filterParams = {
    granularity,
    start_date: startDate || undefined,
    end_date: endDate || undefined,
    district: district || undefined,
    ngo_id: ngoId || undefined,
    activity_type: activityType || undefined,
    status: statusFilter || undefined,
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rep, ngoList] = await Promise.all([
        govApi.reports(filterParams),
        govApi.listNgos(),
      ]);
      setReport(rep);
      setNgos(ngoList);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [granularity, startDate, endDate, district, ngoId, activityType, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const csvUrl = govApi.exportCsvUrl({
    start_date: startDate || undefined,
    end_date: endDate || undefined,
    district: district || undefined,
    ngo_id: ngoId || undefined,
    activity_type: activityType || undefined,
    status: statusFilter || undefined,
  });

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const resp = await fetch(csvUrl, { credentials: "include" });
      if (!resp.ok) {
        throw new Error(`Export failed (${resp.status})`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "femsense_welfare_report.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("CSV report downloaded.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not download CSV report.", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#252338]">Reports &amp; Analytics</h1>
          <p className="text-sm text-slate-600">
            SQL-aggregated monitoring analytics without join double-counting, plus formula-safe CSV
            exports.
          </p>
        </div>
        <Button
          type="button"
          variant="gov"
          disabled={exporting}
          onClick={() => void handleExportCsv()}
          className="self-start sm:self-auto"
        >
          <Download className="h-4 w-4" /> {exporting ? "Exporting..." : "Export CSV Report"}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="gran">Time Granularity</Label>
            <Select id="gran" value={granularity} onChange={(e) => setGranularity(e.target.value)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="s_date">Start Date</Label>
            <Input id="s_date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="e_date">End Date</Label>
            <Input id="e_date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="dist">District</Label>
            <Input id="dist" placeholder="e.g. Pune" value={district} onChange={(e) => setDistrict(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="ngo_f">NGO</Label>
            <Select id="ngo_f" value={ngoId} onChange={(e) => setNgoId(e.target.value)}>
              <option value="">All NGOs</option>
              {ngos.map((n) => (
                <option key={n.ngo_id} value={n.ngo_id}>
                  {n.ngo_name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="cat_f">Category</Label>
            <Select id="cat_f" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
              <option value="">All Categories</option>
              {ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="st_f">Status</Label>
            <Select id="st_f" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading || !report ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-bold uppercase text-slate-500">Filtered Activities</div>
                <div className="mt-1 text-3xl font-extrabold text-[#1E3A5F]">
                  {report.total_activities}
                </div>
                <div className="text-xs text-emerald-700">Approved: {report.approved_activities}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-bold uppercase text-slate-500">Total Participants</div>
                <div className="mt-1 text-3xl font-extrabold text-[#252338]">
                  {report.total_participants}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Avg Participants / Event
                </div>
                <div className="mt-1 text-3xl font-extrabold text-[#7046A8]">
                  {report.average_participants_per_activity}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Total Pads Distributed
                </div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-700">
                  {report.total_pads_distributed}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>District Bar Summary</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.by_district}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="approved_participants" name="Participants" fill="#1E3A5F" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Timeline ({report.granularity})</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={report.timeline}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="participant_attendances" name="Attendances" stroke="#1E3A5F" strokeWidth={2} />
                    <Line type="monotone" dataKey="pads_distributed" name="Pads" stroke="#059669" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Category Distribution</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={report.by_category}
                      dataKey="total_activities"
                      nameKey="activity_type"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {report.by_category.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Filtered Activity Rows ({report.rows.length})</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">NGO</th>
                    <th className="py-2 pr-3">Event Title</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">District</th>
                    <th className="py-2 pr-3">Participants</th>
                    <th className="py-2 pr-3">Pads</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.map((r) => (
                    <tr key={r.activity_id}>
                      <td className="py-2.5 pr-3 text-xs">{r.ngo_name}</td>
                      <td className="py-2.5 pr-3 font-semibold">{r.event_title}</td>
                      <td className="py-2.5 pr-3 text-xs">{r.activity_type}</td>
                      <td className="py-2.5 pr-3">{formatDate(r.event_date)}</td>
                      <td className="py-2.5 pr-3">{r.district}</td>
                      <td className="py-2.5 pr-3">{r.participant_count}</td>
                      <td className="py-2.5 pr-3">{r.pads_distributed_total}</td>
                      <td className="py-2.5">
                        <Badge className={getStatusBadgeClass(r.status)}>{r.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
