import type {
  AttendanceRecord,
  AuthenticatedActor,
  AuthResponse,
  ChatResponse,
  ChatTurn,
  ConsentRecord,
  CyclePredictionResponse,
  DistributionRecord,
  EvidenceItem,
  GovActivityDetail,
  GovActivitySummary,
  GovDashboardResponse,
  GovNgoSummary,
  GovReportResponse,
  HealthAssessment,
  HealthProfile,
  MenstrualCycle,
  NgoActivity,
  NgoActivityDetail,
  NgoDashboardResponse,
  NgoProfile,
  Role,
  SymptomLog,
  UserDashboardResponse,
} from "@/types/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  errorCode: string;

  constructor(message: string, status: number, errorCode = "api_error") {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
  }
}

function getCookieValue(name: string): string {
  if (typeof document === "undefined") return "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { isFormData?: boolean } = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  if (!options.isFormData && !headers.has("Content-Type") && method !== "GET") {
    headers.set("Content-Type", "application/json");
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = getCookieValue("femsense_csrf_token");
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let errorCode = `http_${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.detail) {
        message = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
      if (errBody?.error_code) errorCode = errBody.error_code;
    } catch {
      // non-JSON response
    }
    throw new ApiError(message, response.status, errorCode);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const authApi = {
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
    accept_privacy_notice: boolean;
  }) =>
    apiFetch<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string; portal?: Role }) =>
    apiFetch<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiFetch<{ message: string }>("/api/auth/logout", {
      method: "POST",
    }),

  me: () => apiFetch<AuthenticatedActor>("/api/auth/me"),
};

export const userApi = {
  dashboard: () => apiFetch<UserDashboardResponse>("/api/user/dashboard"),
  cyclePrediction: () => apiFetch<CyclePredictionResponse>("/api/user/cycle-prediction"),
  chat: (payload: { message: string; history: ChatTurn[] }) =>
    apiFetch<ChatResponse>("/api/user/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getProfile: () => apiFetch<HealthProfile | null>("/api/user/profile"),
  upsertProfile: (payload: Record<string, unknown>) =>
    apiFetch<HealthProfile>("/api/user/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  listCycles: () => apiFetch<MenstrualCycle[]>("/api/user/cycles"),
  createCycle: (payload: Record<string, unknown>) =>
    apiFetch<MenstrualCycle>("/api/user/cycles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCycle: (id: number, payload: Record<string, unknown>) =>
    apiFetch<MenstrualCycle>(`/api/user/cycles/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteCycle: (id: number) =>
    apiFetch<{ message: string }>(`/api/user/cycles/${id}`, { method: "DELETE" }),
  symptomCatalog: () => apiFetch<string[]>("/api/user/symptom-catalog"),
  listSymptoms: () => apiFetch<SymptomLog[]>("/api/user/symptoms"),
  createSymptom: (payload: Record<string, unknown>) =>
    apiFetch<SymptomLog>("/api/user/symptoms", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSymptom: (id: number, payload: Record<string, unknown>) =>
    apiFetch<SymptomLog>(`/api/user/symptoms/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteSymptom: (id: number) =>
    apiFetch<{ message: string }>(`/api/user/symptoms/${id}`, { method: "DELETE" }),
  listConsent: () => apiFetch<ConsentRecord[]>("/api/user/consent"),
  updateConsent: (payload: { consent_type: string; granted: boolean }) =>
    apiFetch<ConsentRecord>("/api/user/consent", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  assessRisk: () =>
    apiFetch<HealthAssessment>("/api/user/assess-risk", { method: "POST" }),
  listAssessments: () => apiFetch<HealthAssessment[]>("/api/user/assessments"),
  getAssessment: (id: number) => apiFetch<HealthAssessment>(`/api/user/assessments/${id}`),
  deleteAccount: (payload: { confirm_email: string; password: string }) =>
    apiFetch<{ message: string }>("/api/user/account", {
      method: "DELETE",
      body: JSON.stringify(payload),
    }),
};

export const ngoApi = {
  dashboard: () => apiFetch<NgoDashboardResponse>("/api/ngo/dashboard"),
  profile: () => apiFetch<NgoProfile>("/api/ngo/profile"),
  listEvents: (params?: { status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<NgoActivity[]>(`/api/ngo/events${suffix}`);
  },
  getEvent: (id: number) => apiFetch<NgoActivityDetail>(`/api/ngo/events/${id}`),
  createEvent: (payload: Record<string, unknown>) =>
    apiFetch<NgoActivity>("/api/ngo/events", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateEvent: (id: number, payload: Record<string, unknown>) =>
    apiFetch<NgoActivity>(`/api/ngo/events/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  addAttendance: (id: number, payload: Record<string, unknown>) =>
    apiFetch<AttendanceRecord>(`/api/ngo/events/${id}/attendance`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAttendance: (eventId: number, attendanceId: number, payload: Record<string, unknown>) =>
    apiFetch<AttendanceRecord>(`/api/ngo/events/${eventId}/attendance/${attendanceId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteAttendance: (eventId: number, attendanceId: number) =>
    apiFetch<{ message: string }>(`/api/ngo/events/${eventId}/attendance/${attendanceId}`, {
      method: "DELETE",
    }),
  addDistribution: (id: number, payload: Record<string, unknown>) =>
    apiFetch<DistributionRecord>(`/api/ngo/events/${id}/distribution`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadEvidence: (id: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<EvidenceItem>(`/api/ngo/events/${id}/evidence`, {
      method: "POST",
      body: form,
      isFormData: true,
    });
  },
  submitEvent: (id: number) =>
    apiFetch<NgoActivity>(`/api/ngo/events/${id}/submit`, { method: "POST" }),
};

export const govApi = {
  dashboard: () => apiFetch<GovDashboardResponse>("/api/gov/dashboard"),
  listNgos: (params?: { district?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.district) qs.set("district", params.district);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<GovNgoSummary[]>(`/api/gov/ngos${suffix}`);
  },
  listEvents: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<GovActivitySummary[]>(`/api/gov/events${suffix}`);
  },
  getEvent: (id: number) => apiFetch<GovActivityDetail>(`/api/gov/events/${id}`),
  updateStatus: (id: number, payload: { status: "APPROVED" | "REJECTED"; remarks?: string }) =>
    apiFetch<GovActivitySummary>(`/api/gov/events/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  reports: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<GovReportResponse>(`/api/gov/reports${suffix}`);
  },
  exportCsvUrl: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return `${API_BASE_URL}/api/gov/export${suffix}`;
  },
};
