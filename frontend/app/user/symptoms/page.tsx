"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, Pencil, Plus, Trash2 } from "lucide-react";
import { userApi, ApiError } from "@/services/api";
import type { SymptomLog } from "@/types/api";
import { cn, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

const DEFAULT_CATALOG = [
  "Irregular periods",
  "Missed periods",
  "Heavy bleeding",
  "Prolonged bleeding",
  "Severe menstrual cramps",
  "Pelvic pain",
  "Acne",
  "Excessive facial or body hair",
  "Hair thinning or hair loss",
  "Skin darkening",
  "Unexpected weight gain",
  "Fatigue",
  "Bloating",
  "Lower back pain",
  "Pain during bowel movements",
  "Bleeding between periods",
  "Dizziness",
  "Fainting",
];

export default function SymptomTrackerPage() {
  const { notify } = useToast();
  const [symptoms, setSymptoms] = useState<SymptomLog[]>([]);
  const [catalog, setCatalog] = useState<string[]>(DEFAULT_CATALOG);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedSymptom, setSelectedSymptom] = useState("Irregular periods");
  const [customSymptom, setCustomSymptom] = useState("");
  const [statusVal, setStatusVal] = useState<"present" | "absent" | "unknown">("present");
  const [severity, setSeverity] = useState<"none" | "mild" | "moderate" | "severe">("mild");
  const [duration, setDuration] = useState("");
  const [recordedDate, setRecordedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hormonalMed, setHormonalMed] = useState(false);
  const [pregnancyPoss, setPregnancyPoss] = useState("no");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [list, cat] = await Promise.all([userApi.listSymptoms(), userApi.symptomCatalog()]);
      setSymptoms(list);
      if (cat.length > 0) setCatalog(cat);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load symptoms.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const symptomName =
      selectedSymptom === "__custom__" ? customSymptom.trim() : selectedSymptom;
    if (!symptomName || symptomName.length < 2) {
      notify("Enter a valid symptom name.", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        symptom_name: symptomName,
        symptom_status: statusVal,
        severity: statusVal === "present" ? severity : "none",
        duration: duration.trim() || null,
        recorded_date: recordedDate,
        clinical_context: {
          hormonal_medication: hormonalMed,
          pregnancy_possibility: pregnancyPoss,
        },
        notes: notes.trim() || null,
      };
      if (editingId !== null) {
        await userApi.updateSymptom(editingId, payload);
        notify("Symptom log updated.", "success");
      } else {
        await userApi.createSymptom(payload);
        notify("Symptom logged successfully.", "success");
      }
      setEditingId(null);
      setCustomSymptom("");
      setDuration("");
      setNotes("");
      await loadData();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Unable to save symptom.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (s: SymptomLog) => {
    setEditingId(s.symptom_id);
    if (catalog.includes(s.symptom_name)) {
      setSelectedSymptom(s.symptom_name);
      setCustomSymptom("");
    } else {
      setSelectedSymptom("__custom__");
      setCustomSymptom(s.symptom_name);
    }
    setStatusVal(s.symptom_status);
    setSeverity(s.severity);
    setDuration(s.duration || "");
    setRecordedDate(s.recorded_date);
    setNotes(s.notes || "");
  };

  const handleDelete = async (id: number) => {
    try {
      await userApi.deleteSymptom(id);
      notify("Symptom entry deleted.", "success");
      if (editingId === id) setEditingId(null);
      await loadData();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not delete entry.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Symptom Tracker</h1>
        <p className="text-sm text-slate-600">
          Explicitly track whether symptoms are present, absent, or unknown, along with severity,
          duration, and relevant clinical context.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{editingId ? "Edit Symptom Entry" : "Record Symptom"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label htmlFor="symptom_select">Symptom</Label>
                <Select
                  id="symptom_select"
                  value={selectedSymptom}
                  onChange={(e) => setSelectedSymptom(e.target.value)}
                >
                  {catalog.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                  <option value="__custom__">+ Other / Additional Symptom</option>
                </Select>
              </div>

              {selectedSymptom === "__custom__" ? (
                <div>
                  <Label htmlFor="custom_symptom">Custom Symptom Name</Label>
                  <Input
                    id="custom_symptom"
                    placeholder="e.g., Frequent urination"
                    value={customSymptom}
                    onChange={(e) => setCustomSymptom(e.target.value)}
                  />
                </div>
              ) : null}

              <div>
                <Label htmlFor="symptom_status">Status</Label>
                <Select
                  id="symptom_status"
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value as "present" | "absent" | "unknown")}
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent (Explicitly No)</option>
                  <option value="unknown">Unknown / Unsure</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="severity">Severity</Label>
                <Select
                  id="severity"
                  value={statusVal === "present" ? severity : "none"}
                  disabled={statusVal !== "present"}
                  onChange={(e) =>
                    setSeverity(e.target.value as "none" | "mild" | "moderate" | "severe")
                  }
                >
                  <option value="none">None</option>
                  <option value="mild">Mild</option>
                  <option value="moderate">Moderate</option>
                  <option value="severe">Severe</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="recorded_date">Recorded Date</Label>
                <Input
                  id="recorded_date"
                  type="date"
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="duration">Duration (Optional)</Label>
                <Input
                  id="duration"
                  placeholder="e.g., 3 months, 4 days"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="ctx_preg">Pregnancy Possibility Context</Label>
                <Select
                  id="ctx_preg"
                  value={pregnancyPoss}
                  onChange={(e) => setPregnancyPoss(e.target.value)}
                >
                  <option value="no">No</option>
                  <option value="unsure">Unsure</option>
                  <option value="yes">Yes</option>
                </Select>
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm font-medium text-[#252338]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#7046A8]"
                    checked={hormonalMed}
                    onChange={(e) => setHormonalMed(e.target.checked)}
                  />
                  On hormonal medication
                </label>
              </div>
            </div>

            <div>
              <Label htmlFor="symptom_notes">Notes (Optional)</Label>
              <Textarea
                id="symptom_notes"
                placeholder="Additional details..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" />
                {saving ? "Saving..." : editingId ? "Update Symptom" : "Save Symptom Log"}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={() => setEditingId(null)}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Symptom History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-44 w-full" />
          ) : symptoms.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No symptoms recorded"
              description="Use the form above to record symptoms (including absent or unknown status for accurate screening)."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Symptom</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Severity</th>
                    <th className="py-2.5 pr-4">Duration</th>
                    <th className="py-2.5 pr-4">Recorded</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {symptoms.map((s) => (
                    <tr key={s.symptom_id}>
                      <td className="py-3 pr-4 font-semibold">{s.symptom_name}</td>
                      <td className="py-3 pr-4">
                        <Badge
                          className={cn(
                            s.symptom_status === "present" && "bg-[#F8E4EC] text-[#7046A8] border-[#7046A8]/25",
                            s.symptom_status === "absent" && "bg-slate-100 text-slate-700 border-slate-300",
                            s.symptom_status === "unknown" && "bg-amber-50 text-amber-800 border-amber-200"
                          )}
                        >
                          {s.symptom_status}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 capitalize">{s.severity}</td>
                      <td className="py-3 pr-4">{s.duration || "—"}</td>
                      <td className="py-3 pr-4">{formatDate(s.recorded_date)}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            aria-label="Edit symptom"
                            onClick={() => handleEdit(s)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete symptom"
                            onClick={() => void handleDelete(s.symptom_id)}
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
