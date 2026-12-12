"use client";

import React from "react";
import {
  Activity,
  Brain,
  CalendarDays,
  History,
  LayoutDashboard,
  Settings,
  UserRound,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { FemSenseAssistant } from "@/components/FemSenseAssistant";
import { Skeleton } from "@/components/ui/feedback";
import { useAuth } from "@/hooks/useAuth";

const USER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/user", icon: LayoutDashboard },
  { label: "My Health Profile", href: "/user/profile", icon: UserRound },
  { label: "Period Tracker", href: "/user/cycles", icon: CalendarDays },
  { label: "Symptom Tracker", href: "/user/symptoms", icon: Activity },
  { label: "AI Health Assistant", href: "/user/assessment", icon: Brain },
  { label: "Assessment History", href: "/user/history", icon: History },
  { label: "Settings", href: "/user/settings", icon: Settings },
];

export default function UserPortalLayout({ children }: { children: React.ReactNode }) {
  const { actor, loading, logout } = useAuth("USER");

  if (loading || !actor) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-8">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <PortalShell theme="user" actor={actor} navItems={USER_NAV} onLogout={logout}>
      {children}
      <FemSenseAssistant />
    </PortalShell>
  );
}
