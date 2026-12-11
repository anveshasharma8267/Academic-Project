"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CalendarDays, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { userApi, ApiError } from "@/services/api";
import type { MenstrualCycle } from "@/types/api";
import { formatDate } from "@/lib/utils";
import { MenstrualCalendar } from "@/components/MenstrualCalendar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

const cycleSchema = z.object({
  period_start_date: z.string().min(1, "Start date is required."),
  period_end_date: z.string().optional(),
  flow_intensity: z.enum(["Light", "Moderate", "Heavy"]),
  pain_severity: z.coerce.number().int().min(0).max(10),
  notes: z.string().max(1000).optional(),
});

type CycleFormValues = z.infer<typeof cycleSchema>;

export default function PeriodTrackerPage() {
  const { notify } = useToast();
  const [cycles, setCycles] = useState<MenstrualCycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CycleFormValues>({
    resolver: zodResolver(cycleSchema),
    defaultValues: {
      period_start_date: "",
      period_end_date: "",
      flow_intensity: "Moderate",
      pain_severity: 3,
      notes: "",
    },
  });

  const loadCycles = useCallback(async () => {
    try {
      const list = await userApi.listCycles();
      setCycles(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load cycles.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadCycles();
  }, [loadCycles]);

  const onSubmit = async (values: CycleFormValues) => {
    try {
      const payload = {
        period_start_date: values.period_start_date,
        period_end_date: values.period_end_date ? values.period_end_date : null,
        flow_intensity: values.flow_intensity,
        pain_severity: values.pain_severity,
        notes: values.notes ? values.notes : null,
      };
      if (editingId !== null) {
        await userApi.updateCycle(editingId, payload);
        notify("Cycle record updated and metrics recalculated.", "success");
      } else {
        await userApi.createCycle(payload);
        notify("Menstrual cycle recorded.", "success");
      }
      setEditingId(null);
      reset({
        period_start_date: "",
        period_end_date: "",
        flow_intensity: "Moderate",
        pain_severity: 3,
        notes: "",
      });
      await loadCycles();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Unable to save cycle record.", "error");
    }
  };

  const handleEdit = (c: MenstrualCycle) => {
    setEditingId(c.cycle_id);
    reset({
      period_start_date: c.period_start_date,
      period_end_date: c.period_end_date || "",
      flow_intensity: c.flow_intensity,
      pain_severity: c.pain_severity,
      notes: c.notes || "",
    });
  };

  const handleDelete = async (id: number) => {
    try {
      await userApi.deleteCycle(id);
      notify("Cycle deleted and affected lengths recalculated.", "success");
      if (editingId === id) setEditingId(null);
      await loadCycles();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not delete cycle.", "error");
    }
  };

  const chartData = [...cycles].reverse();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Period Tracker</h1>
        <p className="text-sm text-slate-600">
          Cycle lengths and bleeding durations are computed from consecutive start dates and
          automatically recalculated whenever records are edited or removed.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{editingId ? "Edit Period Record" : "Log Period Record"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="period_start_date">Period Start Date</Label>
                  <Input id="period_start_date" type="date" {...register("period_start_date")} />
                  {errors.period_start_date ? (
                    <p className="mt-1 text-xs text-red-600">{errors.period_start_date.message}</p>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor="period_end_date">Period End Date (Optional)</Label>
                  <Input id="period_end_date" type="date" {...register("period_end_date")} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="flow_intensity">Flow Intensity</Label>
                  <Select id="flow_intensity" {...register("flow_intensity")}>
                    <option value="Light">Light</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Heavy">Heavy</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="pain_severity">Pain Severity (0–10)</Label>
                  <Input
                    id="pain_severity"
                    type="number"
                    min={0}
                    max={10}
                    {...register("pain_severity")}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Textarea id="notes" placeholder="Clots, spotting, disruption..." {...register("notes")} />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={isSubmitting} className="flex-1">
                  <Plus className="h-4 w-4" />
                  {isSubmitting
                    ? "Saving..."
                    : editingId
                      ? "Update Cycle"
                      : "Save Cycle Record"}
                </Button>
                {editingId ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingId(null);
                      reset({
                        period_start_date: "",
                        period_end_date: "",
                        flow_intensity: "Moderate",
                        pain_severity: 3,
                        notes: "",
                      });
                    }}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Menstrual Calendar</CardTitle>
          </CardHeader>
          <CardContent>
            <MenstrualCalendar cycles={cycles} />
          </CardContent>
        </Card>
      </div>

      {/* Trends Chart */}
      {chartData.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Cycle Length &amp; Bleeding Duration Trends</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="period_start_date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="cycle_length_days" name="Cycle Length (days)" fill="#7046A8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="bleeding_duration_days" name="Bleeding Days" fill="#EC4899" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Cycle History Table */}
      <Card>
        <CardHeader>
          <CardTitle>Menstrual Cycle History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : cycles.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No cycle records yet"
              description="Add your first period start date above to begin calculating cycle lengths and trends."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Start Date</th>
                    <th className="py-2.5 pr-4">End Date</th>
                    <th className="py-2.5 pr-4">Cycle Length</th>
                    <th className="py-2.5 pr-4">Bleeding</th>
                    <th className="py-2.5 pr-4">Flow</th>
                    <th className="py-2.5 pr-4">Pain</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cycles.map((c) => (
                    <tr key={c.cycle_id}>
                      <td className="py-3 pr-4 font-semibold">{formatDate(c.period_start_date)}</td>
                      <td className="py-3 pr-4">{formatDate(c.period_end_date)}</td>
                      <td className="py-3 pr-4">
                        {c.cycle_length_days !== null ? `${c.cycle_length_days} d` : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        {c.bleeding_duration_days !== null ? `${c.bleeding_duration_days} d` : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className="bg-[#EDE5FA] text-[#7046A8] border-[#7046A8]/20">
                          {c.flow_intensity}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">{c.pain_severity}/10</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            aria-label="Edit cycle"
                            onClick={() => handleEdit(c)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete cycle"
                            onClick={() => void handleDelete(c.cycle_id)}
                            className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
