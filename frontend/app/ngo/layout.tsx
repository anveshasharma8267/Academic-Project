"use client";

import React from "react";
import {
  Building2,
  Camera,
  ClipboardList,
  LayoutDashboard,
  PackageCheck,
  PlusCircle,
  Users,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { Skeleton } from "@/components/ui/feedback";
import { useAuth } from "@/hooks/useAuth";

const NGO_NAV: NavItem[] = [
  { label: "Dashboard", href: "/ngo", icon: LayoutDashboard },
  { label: "Create Activity", href: "/ngo/create", icon: PlusCircle },
  { label: "My Activities", href: "/ngo/activities", icon: ClipboardList },
  { label: "Attendance", href: "/ngo/attendance", icon: Users },
  { label: "Distribution", href: "/ngo/distribution", icon: PackageCheck },
  { label: "Evidence", href: "/ngo/evidence", icon: Camera },
  { label: "Profile", href: "/ngo/profile", icon: Building2 },
];

export default function NgoPortalLayout({ children }: { children: React.ReactNode }) {
  const { actor, loading, logout } = useAuth("NGO");

  if (loading || !actor) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-8">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <PortalShell theme="ngo" actor={actor} navItems={NGO_NAV} onLogout={logout}>
      {children}
    </PortalShell>
  );
}
