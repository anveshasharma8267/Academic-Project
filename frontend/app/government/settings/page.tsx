"use client";

import React from "react";
import { Building2, Lock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function GovSettingsPage() {
  const { actor } = useAuth("GOVERNMENT");
  if (!actor) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">Official Profile &amp; Jurisdiction</h1>
        <p className="text-sm text-slate-600">
          Administrative authorization and data-isolation scope for your government account.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#1E3A5F]" /> Official Credentials
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Officer Name</div>
            <div className="mt-1 font-semibold">{actor.full_name}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Email</div>
            <div className="mt-1">{actor.email}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Department</div>
            <div className="mt-1">{actor.department}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Designation</div>
            <div className="mt-1">{actor.designation}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Assigned State</div>
            <div className="mt-1 font-semibold">{actor.assigned_state}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Assigned District</div>
            <div className="mt-1 font-semibold">
              {actor.assigned_district || "All Districts (Statewide)"}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-300 bg-slate-50">
        <CardContent className="flex items-start gap-3 p-5 text-xs text-slate-700">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#1E3A5F]" />
          <div>
            <strong>Strict Health Privacy Boundary:</strong> Government monitoring credentials
            exclusively access <code className="font-semibold">femsense_welfare</code> aggregate
            public welfare records. Individual menstrual health records, symptoms, profiles, and AI
            assessments in <code className="font-semibold">femsense_health</code> are inaccessible.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
