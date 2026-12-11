"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info, Save, ShieldAlert } from "lucide-react";
import { userApi, ApiError } from "@/services/api";
import type { HealthProfile } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { Skeleton } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";

const BLOOD_GROUPS = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

const profileSchema = z.object({
  full_name: z.string().min(2, "Name must be at least 2 characters."),
  age: z.coerce.number().int().min(12, "Minimum age is 12.").max(48, "Maximum age is 48."),
  height_cm: z.coerce.number().min(100, "Min 100 cm").max(230, "Max 230 cm"),
  weight_kg: z.coerce.number().min(25, "Min 25 kg").max(250, "Max 250 kg"),
  blood_group: z.string().optional(),
  age_at_first_menstruation: z.string().optional(),
  hormonal_medication: z.boolean().default(false),
  pregnancy_possibility: z.enum(["no", "yes", "unsure"]).default("no"),
  medical_history: z.string().max(2000).optional(),
  previously_diagnosed_conditions: z.string().max(2000).optional(),
  is_synthetic_adolescent_case: z.boolean().default(false),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function UserProfilePage() {
  const { notify } = useToast();
  const [profile, setProfile] = useState<HealthProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      age: 24,
      height_cm: 160,
      weight_kg: 58,
      blood_group: "",
      age_at_first_menstruation: "",
      hormonal_medication: false,
      pregnancy_possibility: "no",
      medical_history: "",
      previously_diagnosed_conditions: "",
      is_synthetic_adolescent_case: false,
    },
  });

  const watchedAge = watch("age");

  useEffect(() => {
    Promise.all([userApi.getProfile(), userApi.dashboard()])
      .then(([p, dash]) => {
        setProfile(p);
        if (p) {
          reset({
            full_name: p.full_name,
            age: p.age,
            height_cm: p.height_cm,
            weight_kg: p.weight_kg,
            blood_group: p.blood_group || "",
            age_at_first_menstruation: p.age_at_first_menstruation
              ? String(p.age_at_first_menstruation)
              : "",
            hormonal_medication: p.hormonal_medication,
            pregnancy_possibility: p.pregnancy_possibility,
            medical_history: p.medical_history || "",
            previously_diagnosed_conditions: p.previously_diagnosed_conditions || "",
            is_synthetic_adolescent_case: p.is_synthetic_adolescent_case,
          });
        } else {
          reset((prev) => ({ ...prev, full_name: dash.full_name }));
        }
      })
      .catch((err) => notify(err instanceof Error ? err.message : "Failed to load profile.", "error"))
      .finally(() => setLoading(false));
  }, [notify, reset]);

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      const payload = {
        full_name: values.full_name,
        age: values.age,
        height_cm: values.height_cm,
        weight_kg: values.weight_kg,
        blood_group: values.blood_group ? values.blood_group : null,
        age_at_first_menstruation: values.age_at_first_menstruation
          ? Number(values.age_at_first_menstruation)
          : null,
        hormonal_medication: values.hormonal_medication,
        pregnancy_possibility: values.pregnancy_possibility,
        medical_history: values.medical_history || null,
        previously_diagnosed_conditions: values.previously_diagnosed_conditions || null,
        is_synthetic_adolescent_case: values.is_synthetic_adolescent_case,
      };
      const updated = await userApi.upsertProfile(payload);
      setProfile(updated);
      notify("Health profile saved and BMI recalculated.", "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not save profile.", "error");
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#252338]">My Health Profile</h1>
        <p className="text-sm text-slate-600">
          BMI is calculated automatically by the backend. Blood group is informational only and never
          used as a disease risk predictor.
        </p>
      </div>

      {profile ? (
        <Card className="border-[#7046A8]/20 bg-[#EDE5FA]/50">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#7046A8]">
                Backend-Computed Anthropometric Metric
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#252338]">
                BMI: {profile.bmi.toFixed(2)} kg/m²
              </div>
              <p className="mt-1 text-xs text-slate-700">{profile.bmi_guidance}</p>
            </div>
            <Info className="h-8 w-8 shrink-0 text-[#7046A8]" />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Personal Baseline &amp; Clinical Context</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" {...register("full_name")} />
                {errors.full_name ? (
                  <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="age">Age (12–48 years)</Label>
                <Input id="age" type="number" {...register("age")} />
                {errors.age ? (
                  <p className="mt-1 text-xs text-red-600">{errors.age.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="height_cm">Height (cm)</Label>
                <Input id="height_cm" type="number" step="0.1" {...register("height_cm")} />
                {errors.height_cm ? (
                  <p className="mt-1 text-xs text-red-600">{errors.height_cm.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="weight_kg">Weight (kg)</Label>
                <Input id="weight_kg" type="number" step="0.1" {...register("weight_kg")} />
                {errors.weight_kg ? (
                  <p className="mt-1 text-xs text-red-600">{errors.weight_kg.message}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="blood_group">Blood Group (Optional)</Label>
                <Select id="blood_group" {...register("blood_group")}>
                  <option value="">Prefer not to specify</option>
                  {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="age_at_first_menstruation">
                  Age at First Menstruation (Optional)
                </Label>
                <Input
                  id="age_at_first_menstruation"
                  type="number"
                  placeholder="e.g. 13"
                  {...register("age_at_first_menstruation")}
                />
              </div>

              <div>
                <Label htmlFor="pregnancy_possibility">Possibility of Pregnancy</Label>
                <Select id="pregnancy_possibility" {...register("pregnancy_possibility")}>
                  <option value="no">No</option>
                  <option value="unsure">Unsure</option>
                  <option value="yes">Yes</option>
                </Select>
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2.5 text-sm font-medium text-[#252338]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#7046A8]"
                    {...register("hormonal_medication")}
                  />
                  Currently using hormonal medication
                </label>
              </div>
            </div>

            {Number(watchedAge) < 18 ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div className="space-y-2">
                    <p>
                      <strong>Under-18 Safeguarding Notice:</strong> Real minor health data
                      collection is disabled until guardian consent and child-data safeguarding
                      workflows are verified. Adolescent BMI is never judged via adult cutoffs.
                    </p>
                    <label className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#7046A8]"
                        {...register("is_synthetic_adolescent_case")}
                      />
                      Synthetic Adolescent Academic Demonstration Case (non-real evaluation data)
                    </label>
                  </div>
                </div>
              </div>
            ) : null}

            <div>
              <Label htmlFor="medical_history">Relevant Menstrual History (Optional)</Label>
              <Textarea
                id="medical_history"
                placeholder="Notes on cycle patterns, family menstrual history, etc."
                {...register("medical_history")}
              />
            </div>

            <div>
              <Label htmlFor="previously_diagnosed_conditions">
                Previously Diagnosed Conditions (Optional)
              </Label>
              <Textarea
                id="previously_diagnosed_conditions"
                placeholder="e.g., Thyroid disorder, anemia, prior clinical evaluations"
                {...register("previously_diagnosed_conditions")}
              />
            </div>

            <Button type="submit" disabled={isSubmitting}>
              <Save className="h-4 w-4" />
              {isSubmitting ? "Saving Profile..." : "Save Health Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
