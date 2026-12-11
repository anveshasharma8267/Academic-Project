"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PackageCheck, Plus } from "lucide-react";
import { ngoApi, ApiError } from "@/services/api";
import type { NgoActivity, NgoActivityDetail } from "@/types/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function NgoDistributionPage() {
  const { notify } = useToast();
  const [events, setEvents] = useState<NgoActivity[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<NgoActivityDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [pads, setPads] = useState(100);
  const [participants, setParticipants] = useState(25);
  const [distDate, setDistDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(async (id: number) => {
    const d = await ngoApi.getEvent(id);
    setDetail(d);
  }, []);

  useEffect(() => {
    ngoApi
      .listEvents()
      .then((list) => {
        setEvents(list);
        if (list[0]) {
          setSelectedId(list[0].activity_id);
          void loadDetail(list[0].activity_id);
        }
      })
      .finally(() => setLoading(false));
  }, [loadDetail]);

  const editable = detail?.status === "DRAFT" || detail?.status === "REJECTED";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    try {
      await ngoApi.addDistribution(selectedId, {
        pads_distributed: pads,
        participant_count: participants,
        distribution_date: distDate,
        notes: notes.trim() || null,
      });
      notify("Sanitary pad distribution recorded.", "success");
      setNotes("");
      await loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to save distribution.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton className="h-80 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Sanitary Pad Distribution</h1>
        <p className="text-sm text-slate-600">
          Log event-wise sanitary pad counts and beneficiaries while preventing duplicate distribution
          counting.
        </p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No activities created yet"
          description="Create an activity first to log sanitary pad distribution records."
        />
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="w-full max-w-md">
                <Label htmlFor="dist_act">Select Activity</Label>
                <Select
                  id="dist_act"
                  value={selectedId ?? ""}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setSelectedId(id);
                    void loadDetail(id);
                  }}
                >
                  {events.map((ev) => (
                    <option key={ev.activity_id} value={ev.activity_id}>
                      {ev.event_title} ({ev.status})
                    </option>
                  ))}
                </Select>
              </div>
              {detail ? (
                <div>
                  <div className="text-xs text-slate-500">Event Pads Total</div>
                  <div className="text-2xl font-extrabold text-[#059669]">
                    {detail.pads_distributed_total}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Log Distribution Batch</CardTitle>
              </CardHeader>
              <CardContent>
                {!editable ? (
                  <p className="text-sm text-amber-800">
                    Distribution cannot be added after activity is {detail?.status}.
                  </p>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <Label htmlFor="pads">Sanitary Pads Distributed</Label>
                      <Input
                        id="pads"
                        type="number"
                        min={1}
                        value={pads}
                        onChange={(e) => setPads(Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="rec_p">Participants Receiving Pads</Label>
                      <Input
                        id="rec_p"
                        type="number"
                        min={1}
                        value={participants}
                        onChange={(e) => setParticipants(Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <Label htmlFor="dist_date">Distribution Date</Label>
                      <Input
                        id="dist_date"
                        type="date"
                        value={distDate}
                        onChange={(e) => setDistDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="dist_notes">Optional Notes</Label>
                      <Textarea
                        id="dist_notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                    <Button type="submit" variant="ngo" disabled={saving} className="w-full">
                      <Plus className="h-4 w-4" />
                      {saving ? "Recording..." : "Record Distribution"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Distribution History</CardTitle>
              </CardHeader>
              <CardContent>
                {!detail || detail.distribution_records.length === 0 ? (
                  <p className="text-sm text-slate-500">No distribution batches logged yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3">Pads</th>
                          <th className="py-2 pr-3">Recipients</th>
                          <th className="py-2">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detail.distribution_records.map((d) => (
                          <tr key={d.distribution_id}>
                            <td className="py-2.5 pr-3">{formatDate(d.distribution_date)}</td>
                            <td className="py-2.5 pr-3 font-bold text-[#059669]">
                              {d.pads_distributed}
                            </td>
                            <td className="py-2.5 pr-3">{d.participant_count}</td>
                            <td className="py-2.5 text-xs text-slate-600">{d.notes || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
