"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, ShieldCheck, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AuthenticatedActor } from "@/types/api";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

type PortalTheme = "user" | "ngo" | "government";

const THEME_STYLES: Record<
  PortalTheme,
  {
    pageBg: string;
    sidebarBg: string;
    brandBadge: string;
    activeItem: string;
    hoverItem: string;
    accentPill: string;
    portalTitle: string;
  }
> = {
  user: {
    pageBg: "bg-gradient-to-br from-[#F8E4EC]/35 via-white to-[#EDE5FA]/45",
    sidebarBg: "bg-white border-r border-[#7046A8]/15",
    brandBadge: "bg-[#7046A8] text-white",
    activeItem: "bg-[#EDE5FA] text-[#7046A8] font-bold shadow-sm",
    hoverItem: "text-slate-700 hover:bg-[#F8E4EC]/60 hover:text-[#252338]",
    accentPill: "bg-[#F8E4EC] text-[#7046A8]",
    portalTitle: "User Health Portal",
  },
  ngo: {
    pageBg: "bg-gradient-to-br from-teal-50/40 via-white to-emerald-50/40",
    sidebarBg: "bg-white border-r border-teal-200/70",
    brandBadge: "bg-[#0F766E] text-white",
    activeItem: "bg-teal-100/80 text-[#0F766E] font-bold shadow-sm",
    hoverItem: "text-slate-700 hover:bg-teal-50 hover:text-teal-950",
    accentPill: "bg-emerald-100 text-emerald-900",
    portalTitle: "NGO Field Portal",
  },
  government: {
    pageBg: "bg-slate-50",
    sidebarBg: "bg-[#122640] text-white border-r border-slate-800",
    brandBadge: "bg-white text-[#1E3A5F]",
    activeItem: "bg-[#1E3A5F] text-white font-bold shadow-sm ring-1 ring-white/20",
    hoverItem: "text-slate-200 hover:bg-white/10 hover:text-white",
    accentPill: "bg-blue-900/60 text-blue-100 border border-blue-400/30",
    portalTitle: "Government Monitoring Portal",
  },
};

export function PortalShell({
  theme,
  actor,
  navItems,
  onLogout,
  children,
}: {
  theme: PortalTheme;
  actor: AuthenticatedActor;
  navItems: NavItem[];
  onLogout: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const styles = THEME_STYLES[theme];

  const subtitle =
    actor.role === "NGO"
      ? actor.ngo_name || "Authorized NGO Worker"
      : actor.role === "GOVERNMENT"
        ? `${actor.assigned_state || ""}${actor.assigned_district ? ` · ${actor.assigned_district}` : " (Statewide)"}`
        : "Private Isolated Health Space";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between gap-2 px-2">
          <Link href="/" className="flex items-center gap-2.5">
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold",
                styles.brandBadge
              )}
            >
              FS
            </span>
            <div>
              <div className="text-sm font-extrabold tracking-tight">FemSense AI</div>
              <div
                className={cn(
                  "text-[11px] font-medium",
                  theme === "government" ? "text-slate-300" : "text-slate-500"
                )}
              >
                {styles.portalTitle}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={cn(
            "mb-5 rounded-xl p-3 text-xs",
            theme === "government" ? "bg-white/10" : "bg-slate-100/80"
          )}
        >
          <div className="font-bold truncate">{actor.full_name}</div>
          <div
            className={cn(
              "mt-0.5 truncate",
              theme === "government" ? "text-slate-300" : "text-slate-600"
            )}
          >
            {subtitle}
          </div>
          <span
            className={cn(
              "mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
              styles.accentPill
            )}
          >
            <ShieldCheck className="h-3 w-3" /> {actor.role}
          </span>
        </div>

        <nav className="space-y-1" aria-label="Portal Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== `/${theme}` && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? styles.activeItem : styles.hoverItem
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={() => void onLogout()}
        className={cn(
          "mt-6 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
          theme === "government"
            ? "text-red-200 hover:bg-red-500/20"
            : "text-red-600 hover:bg-red-50"
        )}
      >
        <LogOut className="h-4 w-4" />
        <span>Logout</span>
      </button>
    </div>
  );

  return (
    <div className={cn("min-h-screen flex flex-col lg:flex-row", styles.pageBg)}>
      {/* Mobile Header */}
      <header
        className={cn(
          "sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 lg:hidden",
          theme === "government"
            ? "border-slate-800 bg-[#122640] text-white"
            : "border-slate-200 bg-white/95 backdrop-blur"
        )}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold",
              styles.brandBadge
            )}
          >
            FS
          </span>
          <div>
            <div className="text-sm font-bold">FemSense AI</div>
            <div className="text-[11px] opacity-75">{styles.portalTitle}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-2 hover:bg-black/5"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className={cn("relative z-50 w-72 max-w-[85vw]", styles.sidebarBg)}>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Desktop Sidebar */}
      <aside className={cn("hidden w-64 shrink-0 lg:block", styles.sidebarBg)}>
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
