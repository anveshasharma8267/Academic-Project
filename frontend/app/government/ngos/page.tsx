"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { govApi } from "@/services/api";
import type { GovNgoSummary } from "@/types/api";
import { getStatusBadgeClass } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

export default function GovNgosPage() {
  const [ngos, setNgos] = useState<GovNgoSummary[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await govApi.listNgos({ search: search || undefined });
      setNgos(list);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">NGO Management</h1>
        <p className="text-sm text-slate-600">
          View registered NGOs operating in your authorized state/district jurisdiction.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search NGO name or registration number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : ngos.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No registered NGOs found"
          description="No NGOs matched your search inside your assigned jurisdiction."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {ngos.map((ngo) => (
            <Card key={ngo.ngo_id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                <div>
                  <CardTitle>{ngo.ngo_name}</CardTitle>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Reg: {ngo.registration_number} · {ngo.district}, {ngo.state}
                  </div>
                </div>
                <Badge className={getStatusBadgeClass(ngo.verification_status)}>
                  {ngo.verification_status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-slate-700">
                <div>
                  {ngo.email} · {ngo.phone}
                </div>
                <div className="text-slate-500">{ngo.address}</div>
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <div className="text-slate-500">Submitted</div>
                    <div className="text-base font-extrabold text-[#1E3A5F]">
                      {ngo.total_submitted_activities}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Approved</div>
                    <div className="text-base font-extrabold text-emerald-700">
                      {ngo.approved_activities}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Approved Pads</div>
                    <div className="text-base font-extrabold text-[#252338]">
                      {ngo.total_approved_pads}
                    </div>
                  </div>
                </div>
                <Link
                  href={`/government/monitoring?ngo_id=${ngo.ngo_id}`}
                  className="inline-block font-bold text-[#1E3A5F] hover:underline"
                >
                  Inspect NGO Activities →
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
