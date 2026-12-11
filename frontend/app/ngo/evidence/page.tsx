"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Camera, Upload } from "lucide-react";
import { API_BASE_URL, ngoApi, ApiError } from "@/services/api";
import type { NgoActivity, NgoActivityDetail } from "@/types/api";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

export default function NgoEvidencePage() {
  const { notify } = useToast();
  const [events, setEvents] = useState<NgoActivity[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<NgoActivityDetail | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(e.target.files || []);
    previews.forEach((url) => URL.revokeObjectURL(url));
    setFiles(chosen);
    setPreviews(chosen.map((f) => URL.createObjectURL(f)));
  };

  const handleUpload = async () => {
    if (!selectedId || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        await ngoApi.uploadEvidence(selectedId, file);
      }
      notify(`Uploaded ${files.length} EXIF-stripped evidence photo(s).`, "success");
      previews.forEach((url) => URL.revokeObjectURL(url));
      setFiles([]);
      setPreviews([]);
      await loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const editable = detail?.status === "DRAFT" || detail?.status === "REJECTED";

  if (loading) return <Skeleton className="h-80 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Event Evidence Upload</h1>
        <p className="text-sm text-slate-600">
          Upload multiple JPEG, PNG, or WEBP photographs (max 5 MB each). EXIF camera &amp; GPS
          metadata are automatically stripped on upload.
        </p>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No activities available"
          description="Create an activity draft before uploading field photographs."
        />
      ) : (
        <>
          <Card>
            <CardContent className="p-4">
              <div className="max-w-md">
                <Label htmlFor="ev_act">Select Activity</Label>
                <Select
                  id="ev_act"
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upload Photographs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!editable ? (
                <p className="text-sm text-amber-800">
                  Evidence cannot be added once an activity is {detail?.status}.
                </p>
              ) : (
                <>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleFileChange}
                    className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-xl file:border-0 file:bg-teal-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#0F766E] hover:file:bg-teal-100"
                  />

                  {previews.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {previews.map((src, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={i}
                          src={src}
                          alt={`Selected preview ${i + 1}`}
                          className="h-32 w-full rounded-xl border border-slate-200 object-cover"
                        />
                      ))}
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    variant="ngo"
                    disabled={files.length === 0 || uploading}
                    onClick={() => void handleUpload()}
                  >
                    <Upload className="h-4 w-4" />
                    {uploading ? "Uploading..." : `Upload ${files.length || ""} Photo(s)`}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Uploaded Evidence Gallery ({detail?.evidence_items.length || 0})</CardTitle>
            </CardHeader>
            <CardContent>
              {!detail || detail.evidence_items.length === 0 ? (
                <p className="text-sm text-slate-500">No evidence photos uploaded yet.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {detail.evidence_items.map((item) => (
                    <div
                      key={item.evidence_id}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`${API_BASE_URL}${item.download_url}`}
                        alt={item.file_name}
                        className="h-44 w-full object-cover"
                      />
                      <div className="p-3 text-xs">
                        <div className="truncate font-bold text-[#252338]">{item.file_name}</div>
                        <div className="mt-0.5 text-slate-500">
                          {(item.file_size / 1024).toFixed(1)} KB · {formatDateTime(item.uploaded_at)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
