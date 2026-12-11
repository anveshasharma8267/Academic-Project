"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Compass, Info, Save, Send } from "lucide-react";
import { ngoApi, ApiError } from "@/services/api";
import { LeafletMap } from "@/components/LeafletMap";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

const CATEGORIES = [
  "Menstrual awareness session",
  "Sanitary pad distribution",
  "Hygiene awareness workshop",
  "Community outreach programme",
  "School awareness programme",
] as const;

const activitySchema = z.object({
  event_title: z.string().min(3, "Title must be at least 3 characters."),
  activity_type: z.enum(CATEGORIES),
  description: z.string().min(10, "Provide a clear description (min 10 chars)."),
  event_date: z.string().min(1, "Event date is required."),
  event_time: z.string().min(1, "Event time is required."),
  state: z.string().min(2, "State is required."),
  district: z.string().min(2, "District is required."),
  city_or_village: z.string().min(2, "City or village is required."),
  venue: z.string().min(2, "Venue is required."),
  participant_count: z.coerce.number().int().min(0).max(100000),
  pads_distributed_planned: z.coerce.number().int().min(0).max(500000),
  notes: z.string().optional(),
});

type ActivityFormValues = z.infer<typeof activitySchema>;

function CreateActivityContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const editIdParam = searchParams.get("edit");
  const editId = editIdParam ? Number(editIdParam) : null;

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationSource, setLocationSource] = useState<"device_gps" | "manual_entry" | "unset">(
    "unset"
  );
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [submitMode, setSubmitMode] = useState<"draft" | "submit">("draft");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      activity_type: "Menstrual awareness session",
      event_date: new Date().toISOString().slice(0, 10),
      event_time: "10:30",
      state: "Maharashtra",
      district: "Pune",
      participant_count: 0,
      pads_distributed_planned: 0,
    },
  });

  useEffect(() => {
    if (!editId) return;
    ngoApi
      .getEvent(editId)
      .then((ev) => {
        reset({
          event_title: ev.event_title,
          activity_type: ev.activity_type as (typeof CATEGORIES)[number],
          description: ev.description,
          event_date: ev.event_date,
          event_time: ev.event_time.slice(0, 5),
          state: ev.state,
          district: ev.district,
          city_or_village: ev.city_or_village,
          venue: ev.venue,
          participant_count: ev.participant_count,
          pads_distributed_planned: ev.pads_distributed_planned,
          notes: ev.notes || "",
        });
        if (ev.latitude !== null && ev.longitude !== null) {
          setCoords({ lat: ev.latitude, lng: ev.longitude });
        }
        setLocationSource(ev.location_source);
        setGpsAccuracy(ev.gps_accuracy);
      })
      .catch((err) => notify(err instanceof Error ? err.message : "Could not load activity.", "error"));
  }, [editId, notify, reset]);

  const captureBrowserLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage("Browser geolocation unavailable; enter coordinates manually or click the map.");
      return;
    }
    setGeoMessage("Requesting browser GPS permission...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocationSource("device_gps");
        setGpsAccuracy(Math.round(pos.coords.accuracy));
        setGeoMessage(
          `Device GPS captured (±${Math.round(pos.coords.accuracy)} m accuracy).`
        );
      },
      (err) => {
        setGeoMessage(
          `Location permission denied or unavailable (${err.message}). Click the map or enter coordinates manually.`
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const onSubmit = async (values: ActivityFormValues) => {
    try {
      const payload = {
        ...values,
        event_time: values.event_time.length === 5 ? `${values.event_time}:00` : values.event_time,
        latitude: coords ? coords.lat : null,
        longitude: coords ? coords.lng : null,
        location_source: coords ? locationSource : "unset",
        gps_accuracy: locationSource === "device_gps" ? gpsAccuracy : null,
        notes: values.notes || null,
      };

      const saved = editId
        ? await ngoApi.updateEvent(editId, payload)
        : await ngoApi.createEvent(payload);

      if (submitMode === "submit") {
        await ngoApi.submitEvent(saved.activity_id);
        notify("Activity saved and submitted for government verification.", "success");
      } else {
        notify("Activity draft saved.", "success");
      }
      router.push("/ngo/activities");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to save activity.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">
          {editId ? "Edit Welfare Activity" : "Create Welfare Activity"}
        </h1>
        <p className="text-sm text-slate-600">
          Save drafts before final submission, capture GPS or manual coordinates, and submit for
          government authority verification.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Activity Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="event_title">Event Title</Label>
              <Input id="event_title" placeholder="e.g., Ward 14 Hygiene & Pad Drive" {...register("event_title")} />
              {errors.event_title ? (
                <p className="mt-1 text-xs text-red-600">{errors.event_title.message}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="activity_type">Activity Category</Label>
                <Select id="activity_type" {...register("activity_type")}>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="event_date">Event Date</Label>
                  <Input id="event_date" type="date" {...register("event_date")} />
                </div>
                <div>
                  <Label htmlFor="event_time">Event Time</Label>
                  <Input id="event_time" type="time" {...register("event_time")} />
                </div>
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" placeholder="Objectives, target community, outreach details..." {...register("description")} />
              {errors.description ? (
                <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="state">State</Label>
                <Input id="state" {...register("state")} />
              </div>
              <div>
                <Label htmlFor="district">District</Label>
                <Input id="district" {...register("district")} />
              </div>
              <div>
                <Label htmlFor="city_or_village">City / Village</Label>
                <Input id="city_or_village" {...register("city_or_village")} />
              </div>
              <div>
                <Label htmlFor="venue">Venue</Label>
                <Input id="venue" {...register("venue")} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="participant_count">Expected / Initial Participant Count</Label>
                <Input id="participant_count" type="number" min={0} {...register("participant_count")} />
              </div>
              <div>
                <Label htmlFor="pads_distributed_planned">Sanitary Pads Distributed / Planned</Label>
                <Input id="pads_distributed_planned" type="number" min={0} {...register("pads_distributed_planned")} />
              </div>
            </div>

            <div>
              <Label htmlFor="notes">Optional Notes</Label>
              <Textarea id="notes" {...register("notes")} />
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                type="submit"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => setSubmitMode("draft")}
              >
                <Save className="h-4 w-4" /> Save Draft
              </Button>
              <Button
                type="submit"
                variant="ngo"
                disabled={isSubmitting}
                onClick={() => setSubmitMode("submit")}
              >
                <Send className="h-4 w-4" /> Save &amp; Submit for Review
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Geotagging (Device GPS or Manual Entry)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="ngo"
              className="w-full"
              onClick={captureBrowserLocation}
            >
              <Compass className="h-4 w-4" /> Capture Current Device GPS Location
            </Button>

            {geoMessage ? (
              <div className="rounded-xl bg-teal-50 p-3 text-xs text-teal-950">{geoMessage}</div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="lat_input">Latitude</Label>
                <Input
                  id="lat_input"
                  type="number"
                  step="0.000001"
                  placeholder="18.5204"
                  value={coords?.lat ?? ""}
                  onChange={(e) => {
                    const lat = Number(e.target.value);
                    if (!Number.isNaN(lat)) {
                      setCoords((prev) => ({ lat, lng: prev?.lng ?? 73.8567 }));
                      setLocationSource("manual_entry");
                      setGpsAccuracy(null);
                    }
                  }}
                />
              </div>
              <div>
                <Label htmlFor="lng_input">Longitude</Label>
                <Input
                  id="lng_input"
                  type="number"
                  step="0.000001"
                  placeholder="73.8567"
                  value={coords?.lng ?? ""}
                  onChange={(e) => {
                    const lng = Number(e.target.value);
                    if (!Number.isNaN(lng)) {
                      setCoords((prev) => ({ lat: prev?.lat ?? 18.5204, lng }));
                      setLocationSource("manual_entry");
                      setGpsAccuracy(null);
                    }
                  }}
                />
              </div>
            </div>

            <div className="text-xs text-slate-600">
              Location Source:{" "}
              <strong className="text-[#0F766E]">
                {locationSource === "device_gps"
                  ? `Device GPS (±${gpsAccuracy ?? "?"} m)`
                  : locationSource === "manual_entry"
                    ? "Manual Entry / Map Pin"
                    : "Not set yet"}
              </strong>
            </div>

            <LeafletMap
              pickerMode
              selectedCoords={coords}
              accuracyMeters={gpsAccuracy}
              heightClass="h-64"
              onPickCoords={(lat, lng) => {
                setCoords({ lat, lng });
                setLocationSource("manual_entry");
                setGpsAccuracy(null);
              }}
            />

            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>
                Click anywhere on the map to place a manual pin if browser GPS permission is denied.
                GPS coordinates support location reporting only and do not independently prove an
                event occurred.
              </span>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}

export default function NgoCreateActivityPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading activity form...</div>}>
      <CreateActivityContent />
    </Suspense>
  );
}
