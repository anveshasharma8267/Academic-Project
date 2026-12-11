"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { ngoApi, ApiError } from "@/services/api";
import type { NgoActivity, NgoActivityDetail } from "@/types/api";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function NgoAttendancePage() {
  const { notify } = useToast();
  const [events, setEvents] = useState<NgoActivity[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<NgoActivityDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [editingAttId, setEditingAttId] = useState<number | null>(null);
  const [attendeesRecorded, setAttendeesRecorded] = useState(1);
  const [isUnique, setIsUnique] = useState(true);
  const [isMinorGroup, setIsMinorGroup] = useState(false);
  const [consentStatus, setConsentStatus] = useState<"anonymous_aggregate" | "consented" | "not_provided">(
    "anonymous_aggregate"
  );
  const [participantName, setParticipantName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(async (id: number) => {
    try {
      const d = await ngoApi.getEvent(id);
      setDetail(d);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load attendance.", "error");
    }
  }, [notify]);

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
      const payload = {
        attendees_recorded: consentStatus === "consented" && participantName.trim() ? 1 : attendeesRecorded,
        is_unique_beneficiary: isUnique,
        is_minor_group: isMinorGroup,
        consent_status: consentStatus,
        participant_name: !isMinorGroup && consentStatus === "consented" && participantName.trim() ? participantName.trim() : null,
        phone_number: !isMinorGroup && consentStatus === "consented" && phoneNumber.trim() ? phoneNumber.trim() : null,
        photograph_url: null,
        attendance_date: attendanceDate,
      };
      if (editingAttId !== null) {
        await ngoApi.updateAttendance(selectedId, editingAttId, payload);
        notify("Attendance entry updated.", "success");
      } else {
        await ngoApi.addAttendance(selectedId, payload);
        notify("Attendance recorded.", "success");
      }
      setEditingAttId(null);
      setParticipantName("");
      setPhoneNumber("");
      await loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to save attendance.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (attId: number) => {
    if (!selectedId) return;
    try {
      await ngoApi.deleteAttendance(selectedId, attId);
      notify("Attendance entry deleted.", "success");
      await loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to delete attendance.", "error");
    }
  };

  if (loading) return <Skeleton className="h-80 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Attendance Management</h1>
        <p className="text-sm text-slate-600">
          Record anonymous aggregate attendance or consented adult participation. Identifiable minor
          data is strictly blocked.
        </p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No activities available"
          description="Create an activity first before recording attendance."
        />
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="w-full max-w-md">
                <Label htmlFor="att_activity">Select Activity</Label>
                <Select
                  id="att_activity"
                  value={selectedId ?? ""}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setSelectedId(id);
                    setEditingAttId(null);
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
                <div className="flex gap-4 text-xs">
                  <div>
                    <div className="text-slate-500">Total Attendances</div>
                    <div className="text-lg font-extrabold text-[#0F766E]">
                      {detail.participant_count}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Unique Beneficiaries</div>
                    <div className="text-lg font-extrabold text-[#252338]">
                      {detail.unique_beneficiaries_total}
                    </div>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>{editingAttId ? "Edit Attendance" : "Record Attendance"}</CardTitle>
              </CardHeader>
              <CardContent>
                {!editable ? (
                  <p className="text-sm text-amber-800">
                    Attendance cannot be modified once an activity is {detail?.status}.
                  </p>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="att_count">Participant Count</Label>
                        <Input
                          id="att_count"
                          type="number"
                          min={1}
                          value={attendeesRecorded}
                          onChange={(e) => setAttendeesRecorded(Number(e.target.value))}
                        />
                      </div>
                      <div>
                        <Label htmlFor="att_date">Attendance Date</Label>
                        <Input
                          id="att_date"
                          type="date"
                          value={attendanceDate}
                          onChange={(e) => setAttendanceDate(e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="att_consent">Consent Mode</Label>
                      <Select
                        id="att_consent"
                        value={consentStatus}
                        onChange={(e) =>
                          setConsentStatus(
                            e.target.value as "anonymous_aggregate" | "consented" | "not_provided"
                          )
                        }
                      >
                        <option value="anonymous_aggregate">Anonymous Aggregate Count</option>
                        <option value="consented">Individual Consented Adult Entry</option>
                        <option value="not_provided">Not Provided (Count Only)</option>
                      </Select>
                    </div>

                    <div className="space-y-2 text-xs">
                      <label className="flex items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#0F766E]"
                          checked={isUnique}
                          onChange={(e) => setIsUnique(e.target.checked)}
                        />
                        Unique beneficiaries (exclude repeat attendances)
                      </label>
                      <label className="flex items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#0F766E]"
                          checked={isMinorGroup}
                          onChange={(e) => {
                            setIsMinorGroup(e.target.checked);
                            if (e.target.checked) {
                              setParticipantName("");
                              setPhoneNumber("");
                            }
                          }}
                        />
                        Minor / school participant group (blocks PII fields)
                      </label>
                    </div>

                    {!isMinorGroup && consentStatus === "consented" ? (
                      <div className="space-y-3 rounded-xl bg-teal-50/70 p-3">
                        <div>
                          <Label htmlFor="p_name">Optional Adult Participant Name</Label>
                          <Input
                            id="p_name"
                            value={participantName}
                            onChange={(e) => setParticipantName(e.target.value)}
                          />
                        </div>
                        <div>
                          <Label htmlFor="p_phone">Optional Adult Phone</Label>
                          <Input
                            id="p_phone"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="flex gap-2">
                      <Button type="submit" variant="ngo" disabled={saving} className="flex-1">
                        <Plus className="h-4 w-4" />
                        {saving ? "Saving..." : editingAttId ? "Update Entry" : "Record Attendance"}
                      </Button>
                      {editingAttId ? (
                        <Button type="button" variant="outline" onClick={() => setEditingAttId(null)}>
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Event Attendance Records</CardTitle>
              </CardHeader>
              <CardContent>
                {!detail || detail.attendance_records.length === 0 ? (
                  <p className="text-sm text-slate-500">No attendance entries logged yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3">Count</th>
                          <th className="py-2 pr-3">Type</th>
                          <th className="py-2 pr-3">Consent</th>
                          <th className="py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detail.attendance_records.map((r) => (
                          <tr key={r.attendance_id}>
                            <td className="py-2.5 pr-3">{formatDate(r.attendance_date)}</td>
                            <td className="py-2.5 pr-3 font-bold">{r.attendees_recorded}</td>
                            <td className="py-2.5 pr-3 text-xs">
                              {r.is_unique_beneficiary ? "Unique" : "Repeat"}{" "}
                              {r.is_minor_group ? "· Minor Group" : ""}
                              {r.participant_name ? ` · ${r.participant_name}` : ""}
                            </td>
                            <td className="py-2.5 pr-3">
                              <Badge className="bg-teal-50 text-[#0F766E] border-teal-200">
                                {r.consent_status}
                              </Badge>
                            </td>
                            <td className="py-2.5 text-right">
                              {editable ? (
                                <div className="inline-flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingAttId(r.attendance_id);
                                      setAttendeesRecorded(r.attendees_recorded);
                                      setIsUnique(r.is_unique_beneficiary);
                                      setIsMinorGroup(r.is_minor_group);
                                      setConsentStatus(r.consent_status);
                                      setParticipantName(r.participant_name || "");
                                      setPhoneNumber(r.phone_number || "");
                                      setAttendanceDate(r.attendance_date);
                                    }}
                                    className="rounded p-1 hover:bg-slate-100"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(r.attendance_id)}
                                    className="rounded p-1 text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              ) : (
                                "—"
                              )}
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
        </>
      )}
    </div>
  );
}
