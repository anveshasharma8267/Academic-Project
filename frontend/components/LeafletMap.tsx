"use client";

import React, { useEffect, useRef } from "react";

export interface MapMarkerItem {
  id: number;
  title: string;
  subtitle?: string;
  lat: number;
  lng: number;
  status?: "DRAFT" | "PENDING" | "APPROVED" | "REJECTED";
  details?: string[];
  onSelect?: () => void;
}

const STATUS_COLOR: Record<string, string> = {
  APPROVED: "#059669",
  PENDING: "#D97706",
  REJECTED: "#DC2626",
  DRAFT: "#64748B",
};

export function LeafletMap({
  markers = [],
  center = [19.7515, 75.7139],
  zoom = 6,
  heightClass = "h-80",
  pickerMode = false,
  selectedCoords = null,
  accuracyMeters = null,
  onPickCoords,
}: {
  markers?: MapMarkerItem[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  pickerMode?: boolean;
  selectedCoords?: { lat: number; lng: number } | null;
  accuracyMeters?: number | null;
  onPickCoords?: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);

  useEffect(() => {
    let active = true;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center,
        zoom,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;

      if (pickerMode && onPickCoords) {
        map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
          onPickCoords(Number(ev.latlng.lat.toFixed(6)), Number(ev.latlng.lng.toFixed(6)));
        });
      }
    }

    void initMap();
    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    async function syncMarkers() {
      if (!mapRef.current || !layerGroupRef.current) return;
      const L = (await import("leaflet")).default;
      const group = layerGroupRef.current;
      group.clearLayers();

      const boundsPoints: [number, number][] = [];

      markers.forEach((m) => {
        const color = STATUS_COLOR[m.status || "PENDING"] || "#7046A8";
        const marker = L.circleMarker([m.lat, m.lng], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.9,
        });

        const escapeHtml = (val: string) =>
          val
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

        const detailLines = (m.details || [])
          .map((d) => `<div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(d)}</div>`)
          .join("");
        marker.bindPopup(
          `<div style="min-width:180px;">
            <div style="font-weight:700;color:#252338;font-size:13px;">${escapeHtml(m.title)}</div>
            ${m.subtitle ? `<div style="font-size:12px;color:#0F766E;font-weight:600;">${escapeHtml(m.subtitle)}</div>` : ""}
            ${detailLines}
          </div>`
        );
        if (m.onSelect) {
          marker.on("click", () => m.onSelect?.());
        }
        marker.addTo(group);
        boundsPoints.push([m.lat, m.lng]);
      });

      if (selectedCoords) {
        L.circleMarker([selectedCoords.lat, selectedCoords.lng], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: "#0F766E",
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<strong>Selected Event Location</strong><br/>${selectedCoords.lat}, ${selectedCoords.lng}`
          )
          .addTo(group);

        if (accuracyMeters && accuracyMeters > 0) {
          L.circle([selectedCoords.lat, selectedCoords.lng], {
            radius: Math.min(accuracyMeters, 5000),
            color: "#0F766E",
            fillColor: "#14B8A6",
            fillOpacity: 0.15,
            weight: 1,
          }).addTo(group);
        }
        mapRef.current.setView([selectedCoords.lat, selectedCoords.lng], 13);
      } else if (boundsPoints.length === 1) {
        mapRef.current.setView(boundsPoints[0], 11);
      } else if (boundsPoints.length > 1) {
        mapRef.current.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 12 });
      }
    }

    void syncMarkers();
  }, [markers, selectedCoords, accuracyMeters]);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}
