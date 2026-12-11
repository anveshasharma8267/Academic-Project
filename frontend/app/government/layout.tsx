"use client";

import React from "react";
import {
  BarChart3,
  Building2,
  CheckSquare,
  Eye,
  LayoutDashboard,
  MapPin,
  Settings,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { Skeleton } from "@/components/ui/feedback";
import { useAuth } from "@/hooks/useAuth";

const GOV_NAV: NavItem[] = [
  { label: "Dashboard", href: "/government", icon: LayoutDashboard },
  { label: "NGO Management", href: "/government/ngos", icon: Building2 },
  { label: "Activity Monitoring", href: "/government/monitoring", icon: Eye },
  { label: "Pending Verification", href: "/government/verification", icon: CheckSquare },
  { label: "Activity Map", href: "/government/map", icon: MapPin },
  { label: "Reports", href: "/government/reports", icon: BarChart3 },
  { label: "Settings", href: "/government/settings", icon: Settings },
];

export default function GovernmentPortalLayout({ children }: { children: React.ReactNode }) {
  const { actor, loading, logout } = useAuth("GOVERNMENT");

  if (loading || !actor) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-8">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <PortalShell theme="government" actor={actor} navItems={GOV_NAV} onLogout={logout}>
      {children}
    </PortalShell>
  );
}
