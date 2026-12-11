"use client";

import React, { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { ngoApi } from "@/services/api";
import type { NgoProfile } from "@/types/api";
import { getStatusBadgeClass } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

export default function NgoProfilePage() {
  const [profile, setProfile] = useState<NgoProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ngoApi
      .profile()
      .then(setProfile)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-64 w-full" />;
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">NGO Organization Profile</h1>
        <p className="text-sm text-slate-600">
          Organization details and authorized worker identity stored in{" "}
          <code className="font-semibold">femsense_welfare</code>.
        </p>
      </div>

      <Card className="border-teal-200">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#0F766E]" /> {profile.ngo_name}
          </CardTitle>
          <Badge className={getStatusBadgeClass(profile.verification_status)}>
            {profile.verification_status}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Registration Number</div>
            <div className="mt-1 font-semibold">{profile.registration_number}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">State / District</div>
            <div className="mt-1 font-semibold">
              {profile.district}, {profile.state}
            </div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Organization Email</div>
            <div className="mt-1">{profile.email}</div>
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Contact Phone</div>
            <div className="mt-1">{profile.phone}</div>
          </div>
          <div className="sm:col-span-2">
            <div className="text-xs font-bold uppercase text-slate-500">Registered Address</div>
            <div className="mt-1">{profile.address}</div>
          </div>
          <div className="sm:col-span-2 border-t border-slate-100 pt-4">
            <div className="text-xs font-bold uppercase text-slate-500">
              Active Logged-In Coordinator
            </div>
            <div className="mt-1 font-semibold">
              {profile.worker_name} ({profile.worker_email})
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
