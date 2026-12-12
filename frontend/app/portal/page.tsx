"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Building2,
  HeartHandshake,
  LogIn,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { authApi, ApiError } from "@/services/api";
import type { Role } from "@/types/api";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_CREDENTIALS: Record<Role, { email: string; password: string }> = {
  USER: { email: "demo.user@example.org", password: "Fs!Q2VZzBwu2g9A" },
  NGO: { email: "demo.ngo@example.org", password: "Fs!ZCDnxzxk989A" },
  GOVERNMENT: { email: "demo.gov@example.org", password: "Fs!fhHQdQQlFB9A" },
};

const PORTAL_OPTIONS: {
  id: Role;
  label: string;
  subtitle: string;
  icon: React.ElementType;
  placeholder: string;
}[] = [
  {
    id: "USER",
    label: "User",
    subtitle: "Personal cycle tracking, predictions & AI assistant",
    icon: UserRoundCheck,
    placeholder: "user@example.org",
  },
  {
    id: "NGO",
    label: "NGO",
    subtitle: "Hygiene drives, pad distribution & field evidence",
    icon: HeartHandshake,
    placeholder: "ngo@example.org",
  },
  {
    id: "GOVERNMENT",
    label: "Government",
    subtitle: "District monitoring, verification & impact reports",
    icon: Building2,
    placeholder: "gov@example.org",
  },
];

function PortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const initialPortal = searchParams.get("portal");
  const [selectedPortal, setSelectedPortal] = useState<Role>(
    initialPortal === "NGO" || initialPortal === "GOVERNMENT" || initialPortal === "USER"
      ? initialPortal
      : "USER"
  );
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const fillDemo = () => {
    const creds = DEMO_CREDENTIALS[selectedPortal];
    setValue("email", creds.email, { shouldValidate: true });
    setValue("password", creds.password, { shouldValidate: true });
    setServerError(null);
  };

  const activePortal =
    PORTAL_OPTIONS.find((p) => p.id === selectedPortal) ?? PORTAL_OPTIONS[0];

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await authApi.login({
        email: values.email,
        password: values.password,
        portal: selectedPortal,
      });
      notify(`Welcome back, ${res.user.full_name}`, "success");
      router.replace(res.redirect_path || "/user");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Unable to sign in right now.";
      setServerError(message);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] px-4 py-10 text-white">
      <div className="mx-auto max-w-lg">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-pink-300 transition hover:text-pink-200"
        >
          <ArrowLeft className="h-4 w-4" /> Back to FemSenseAI
        </Link>

        <div className="rounded-3xl border border-pink-200/15 bg-[#0C0A0F] p-6 shadow-[0_0_50px_rgba(244,114,182,0.08)] sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F9A8D4] to-[#EC4899] text-xs font-extrabold text-[#050507]">
              FS
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-pink-200">
                FemSenseAI Portal
              </h1>
              <p className="text-xs text-pink-100/65">
                Sign in as User, NGO, or Government Official
              </p>
            </div>
          </div>

          {/* Role Selector Cards */}
          <div className="mt-6 grid grid-cols-3 gap-2">
            {PORTAL_OPTIONS.map((item) => {
              const Icon = item.icon;
              const active = selectedPortal === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedPortal(item.id);
                    setServerError(null);
                  }}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-xs font-bold transition",
                    active
                      ? "border-pink-300/60 bg-pink-300/15 text-pink-100 shadow-[0_0_16px_rgba(244,114,182,0.18)]"
                      : "border-pink-200/10 bg-white/[0.02] text-pink-100/60 hover:border-pink-200/25 hover:text-pink-100"
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "text-pink-300" : "text-pink-200/50")} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 rounded-xl border border-pink-200/10 bg-white/[0.02] px-3.5 py-2 text-xs text-pink-100/75">
            <strong className="text-pink-200">{activePortal.label} Portal:</strong>{" "}
            {activePortal.subtitle}
          </p>

          {serverError ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-400/40 bg-red-950/50 px-3.5 py-2.5 text-sm text-red-200"
            >
              {serverError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="portal-email" className="mb-1.5 block text-xs font-semibold text-pink-100/80">
                {activePortal.label} Email
              </label>
              <input
                id="portal-email"
                type="email"
                autoComplete="email"
                placeholder={activePortal.placeholder}
                {...register("email")}
                className="w-full rounded-xl border border-pink-200/20 bg-[#050507] px-3.5 py-2.5 text-sm text-white placeholder:text-pink-100/30 focus:border-pink-300 focus:outline-none"
              />
              {errors.email ? (
                <p className="mt-1 text-xs text-red-300">{errors.email.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="portal-password" className="mb-1.5 block text-xs font-semibold text-pink-100/80">
                Password
              </label>
              <input
                id="portal-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                {...register("password")}
                className="w-full rounded-xl border border-pink-200/20 bg-[#050507] px-3.5 py-2.5 text-sm text-white placeholder:text-pink-100/30 focus:border-pink-300 focus:outline-none"
              />
              {errors.password ? (
                <p className="mt-1 text-xs text-red-300">{errors.password.message}</p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FBCFE8] py-2.5 text-sm font-bold text-[#050507] shadow-[0_0_20px_rgba(249,168,212,0.3)] transition hover:bg-pink-200 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {isSubmitting ? "Signing In..." : `Sign In as ${activePortal.label}`}
            </button>
          </form>

          <div className="mt-5 space-y-3 border-t border-pink-200/10 pt-4 text-center text-xs text-pink-100/60">
            <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-pink-200/15 bg-white/[0.03] px-3.5 py-2.5 text-left sm:flex-row">
              <div className="text-[11px] leading-relaxed text-pink-100/75">
                <div className="font-semibold text-pink-200">
                  Demo {activePortal.label} Account
                </div>
                <div>
                  Email: <code className="text-pink-100">{DEMO_CREDENTIALS[selectedPortal].email}</code>
                </div>
                <div>
                  Pass: <code className="text-pink-100">{DEMO_CREDENTIALS[selectedPortal].password}</code>
                </div>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="shrink-0 rounded-lg border border-pink-300/35 bg-pink-300/15 px-3 py-1.5 text-[11px] font-bold text-pink-200 transition hover:bg-pink-300/25"
              >
                Fill Demo
              </button>
            </div>

            {selectedPortal === "USER" ? (
              <div>
                New to FemSenseAI?{" "}
                <Link href="/auth/register" className="font-bold text-pink-300 hover:underline">
                  Create User Account
                </Link>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-[11px] text-pink-100/55">
                <ShieldCheck className="h-3.5 w-3.5 text-pink-300" />
                {activePortal.label} accounts are isolated in{" "}
                <code className="text-pink-200">femsense_welfare</code>.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050507] p-8 text-center text-sm text-pink-200">Loading portal...</div>}>
      <PortalContent />
    </Suspense>
  );
}
