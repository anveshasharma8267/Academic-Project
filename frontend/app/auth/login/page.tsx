"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Lock, LogIn } from "lucide-react";
import { authApi, ApiError } from "@/services/api";
import type { Role } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const initialPortal = searchParams.get("portal");
  const [selectedPortal, setSelectedPortal] = useState<Role | "AUTO">(
    initialPortal === "USER" || initialPortal === "NGO" || initialPortal === "GOVERNMENT"
      ? initialPortal
      : "AUTO"
  );
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const payload =
        selectedPortal === "AUTO"
          ? { email: values.email, password: values.password }
          : { email: values.email, password: values.password, portal: selectedPortal };

      const res = await authApi.login(payload);
      notify(`Welcome back, ${res.user.full_name}`, "success");
      router.replace(res.redirect_path || "/user");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Unable to sign in right now.";
      setServerError(message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EDE5FA] via-white to-[#F8E4EC] px-4 py-10">
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7046A8] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to FemSense AI
        </Link>

        <Card className="border-[#7046A8]/15 shadow-xl">
          <CardHeader className="space-y-1 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7046A8] text-xs font-extrabold text-white">
                FS
              </span>
              <div>
                <CardTitle className="text-xl">Sign In to FemSense AI</CardTitle>
                <p className="text-xs text-slate-600">
                  HttpOnly cookie session with CSRF protection
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div>
              <Label>Portal Selection</Label>
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                {(
                  [
                    { id: "AUTO", label: "Auto" },
                    { id: "USER", label: "User" },
                    { id: "NGO", label: "NGO" },
                    { id: "GOVERNMENT", label: "Gov" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedPortal(item.id)}
                    className={`rounded-lg py-1.5 transition ${
                      selectedPortal === item.id
                        ? "bg-white text-[#7046A8] shadow-sm"
                        : "text-slate-600 hover:text-[#252338]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {serverError ? (
              <div
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {serverError}
              </div>
            ) : null}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...register("email")}
                />
                {errors.email ? (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...register("password")}
                />
                {errors.password ? (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                ) : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <LogIn className="h-4 w-4" />
                {isSubmitting ? "Signing In..." : "Sign In"}
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
              <div>
                Need a personal health account?{" "}
                <Link href="/auth/register" className="font-bold text-[#7046A8] hover:underline">
                  Register as User
                </Link>
              </div>
              <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Lock className="h-3 w-3" /> NGO &amp; Government accounts are provisioned by
                administrators.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading sign-in form...</div>}>
      <LoginContent />
    </Suspense>
  );
}
