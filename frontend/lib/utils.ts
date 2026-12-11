import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type ConcernVisual = {
  label: string;
  description: string;
  badgeClass: string;
  bannerClass: string;
  dotClass: string;
};

export function getConcernVisual(concern: string): ConcernVisual {
  switch (concern) {
    case "no_major_warning_signs_reported":
      return {
        label: "No Major Warning Signs Reported",
        description:
          "No urgent red-flag features detected in reported records. Continue tracking cycles and consult a clinician if new symptoms develop.",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
        bannerClass: "bg-emerald-50 border-emerald-300 text-emerald-950",
        dotClass: "bg-emerald-600",
      };
    case "further_evaluation_recommended":
      return {
        label: "Further Evaluation Recommended",
        description:
          "Reported symptoms or cycle patterns overlap with features warranting routine clinical discussion.",
        badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
        bannerClass: "bg-amber-50 border-amber-300 text-amber-950",
        dotClass: "bg-amber-500",
      };
    case "prompt_medical_evaluation":
      return {
        label: "Prompt Medical Evaluation",
        description:
          "Reported symptoms warrant timely in-person evaluation by a qualified healthcare professional.",
        badgeClass: "bg-orange-100 text-orange-900 border-orange-300",
        bannerClass: "bg-orange-50 border-orange-300 text-orange-950",
        dotClass: "bg-orange-500",
      };
    case "urgent_medical_attention":
      return {
        label: "Urgent Medical Attention",
        description:
          "Deterministic safety rules detected warning signs requiring urgent clinical care.",
        badgeClass: "bg-red-100 text-red-900 border-red-300",
        bannerClass: "bg-red-50 border-red-400 text-red-950",
        dotClass: "bg-red-600",
      };
    default:
      return {
        label: "Insufficient Information",
        description:
          "Available history or AI/knowledge context is insufficient for pattern analysis.",
        badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
        bannerClass: "bg-slate-50 border-slate-300 text-slate-900",
        dotClass: "bg-slate-500",
      };
  }
}

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "APPROVED":
    case "VERIFIED":
      return "bg-emerald-100 text-emerald-800 border-emerald-300";
    case "PENDING":
      return "bg-amber-100 text-amber-900 border-amber-300";
    case "REJECTED":
    case "SUSPENDED":
      return "bg-red-100 text-red-800 border-red-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}
