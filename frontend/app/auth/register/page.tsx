"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, UserPlus } from "lucide-react";
import { authApi, ApiError } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { useToast } from "@/components/ui/toast";

const registerSchema = z
  .object({
    full_name: z.string().min(2, "Full name must be at least 2 characters."),
    email: z.string().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Must include at least one uppercase letter.")
      .regex(/[a-z]/, "Must include at least one lowercase letter.")
      .regex(/\d/, "Must include at least one digit."),
    confirm_password: z.string().min(8, "Please confirm your password."),
    accept_privacy_notice: z.boolean().refine((v) => v === true, {
      message: "You must accept the isolated health-data privacy notice.",
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { accept_privacy_notice: false },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      const res = await authApi.register(values);
      notify("Account created. Welcome to FemSense AI!", "success");
      router.replace(res.redirect_path || "/user");
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Registration failed.");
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
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Create Personal Health Account</CardTitle>
            <p className="text-xs text-slate-600">
              Public registration creates an ordinary USER account isolated inside{" "}
              <code className="font-semibold">femsense_health</code>.
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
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
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" placeholder="Ananya Sharma" {...register("full_name")} />
                {errors.full_name ? (
                  <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="ananya@example.com"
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
                  placeholder="Min 8 chars, upper, lower, number"
                  {...register("password")}
                />
                {errors.password ? (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="confirm_password">Confirm Password</Label>
                <Input
                  id="confirm_password"
                  type="password"
                  placeholder="Re-enter password"
                  {...register("confirm_password")}
                />
                {errors.confirm_password ? (
                  <p className="mt-1 text-xs text-red-600">{errors.confirm_password.message}</p>
                ) : null}
              </div>

              <label className="flex items-start gap-2.5 rounded-xl bg-[#EDE5FA]/60 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded accent-[#7046A8]"
                  {...register("accept_privacy_notice")}
                />
                <span>
                  I understand this is an academic screening prototype, my personal health data is
                  isolated from NGO/Government portals, and adults (18+) or synthetic demo profiles
                  only are permitted in this MVP.
                </span>
              </label>
              {errors.accept_privacy_notice ? (
                <p className="text-xs text-red-600">{errors.accept_privacy_notice.message}</p>
              ) : null}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <UserPlus className="h-4 w-4" />
                {isSubmitting ? "Creating Account..." : "Create Account"}
              </Button>
            </form>

            <p className="border-t border-slate-100 pt-3 text-center text-xs text-slate-600">
              Already registered?{" "}
              <Link href="/auth/login" className="font-bold text-[#7046A8] hover:underline">
                Sign In
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
