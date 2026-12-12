export type Role = "USER" | "NGO" | "GOVERNMENT";

export interface AuthenticatedActor {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  redirect_path: string;
  ngo_id?: number | null;
  ngo_name?: string | null;
  department?: string | null;
  designation?: string | null;
  assigned_state?: string | null;
  assigned_district?: string | null;
}

export interface AuthResponse {
  message: string;
  user: AuthenticatedActor;
  csrf_token: string;
  redirect_path: string;
}

export interface HealthProfile {
  profile_id: number;
  user_id: number;
  full_name: string;
  age: number;
  height_cm: number;
  weight_kg: number;
  bmi: number;
  bmi_guidance: string;
  blood_group: string | null;
  age_at_first_menstruation: number | null;
  medical_history: string | null;
  previously_diagnosed_conditions: string | null;
  hormonal_medication: boolean;
  pregnancy_possibility: "no" | "yes" | "unsure";
  is_synthetic_adolescent_case: boolean;
  updated_at: string;
}

export interface MenstrualCycle {
  cycle_id: number;
  period_start_date: string;
  period_end_date: string | null;
  cycle_length_days: number | null;
  bleeding_duration_days: number | null;
  flow_intensity: "Light" | "Moderate" | "Heavy";
  pain_severity: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SymptomLog {
  symptom_id: number;
  symptom_name: string;
  symptom_status: "present" | "absent" | "unknown";
  severity: "none" | "mild" | "moderate" | "severe";
  duration: string | null;
  recorded_date: string;
  clinical_context: Record<string, unknown> | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PossibleCondition {
  condition: string;
  symptom_match: string;
  supporting_symptoms: string[];
  explanation: string;
  source_ids: string[];
}

export interface MedicalSourceRef {
  source_id: string;
  title: string;
  organization: string;
  source_url: string;
  document_version: string;
  retrieval_date: string;
}

export interface HealthAssessment {
  assessment_id: number;
  assessment_status: string;
  overall_concern: string;
  summary: string;
  possible_conditions: PossibleCondition[];
  supporting_symptoms: string[];
  missing_information: string[];
  warning_signs: string[];
  medical_sources: MedicalSourceRef[];
  next_step: string;
  disclaimer: string;
  llm_provider: string;
  llm_model: string;
  knowledge_base_version: string;
  created_at: string;
}

export interface CycleTrendPoint {
  period_start_date: string;
  cycle_length_days: number | null;
  bleeding_duration_days: number | null;
  pain_severity: number;
  flow_intensity: string;
}

export interface SuspiciousIntervalItem {
  start_date: string;
  next_start_date: string;
  interval_days: number;
  note: string;
}

export interface CyclePredictionResponse {
  last_recorded_period_start: string | null;
  estimated_next_period_date: string | null;
  estimated_period_end_date: string | null;
  estimated_range_start: string | null;
  estimated_range_end: string | null;
  average_cycle_length: number | null;
  average_period_duration: number | null;
  recorded_cycles_count: number;
  valid_intervals_count: number;
  intervals_used: number[];
  days_remaining: number | null;
  cycle_variability_days: number | null;
  prediction_status:
    | "insufficient_history"
    | "limited_history"
    | "regular"
    | "irregular"
    | "overdue";
  current_cycle_day: number | null;
  current_cycle_status: string;
  uncertainty_message: string;
  suspicious_intervals: SuspiciousIntervalItem[];
  disclaimer: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSourceRef {
  source_id: string;
  title: string;
  organization: string;
  source_url: string;
}

export interface ChatResponse {
  reply: string;
  sources: ChatSourceRef[];
  warning_signs: string[];
  used_cycle_prediction: boolean;
  model_used: string;
  disclaimer: string;
}

export interface UserDashboardResponse {
  full_name: string;
  has_profile: boolean;
  profile_age: number | null;
  bmi: number | null;
  last_period_date: string | null;
  average_cycle_length_days: number | null;
  average_bleeding_duration_days: number | null;
  cycle_regularity: "regular" | "irregular" | "insufficient_data";
  cycle_regularity_note: string;
  total_cycles_logged: number;
  total_symptoms_logged: number;
  ai_consent_granted: boolean;
  cycle_prediction: CyclePredictionResponse;
  recent_cycles: MenstrualCycle[];
  recent_symptoms: SymptomLog[];
  latest_assessment: HealthAssessment | null;
  cycle_trends: CycleTrendPoint[];
}

export interface ConsentRecord {
  consent_id: number;
  consent_type: string;
  consent_status: "granted" | "revoked";
  consent_version: string;
  granted_at: string;
  revoked_at: string | null;
}

export interface NgoActivity {
  activity_id: number;
  ngo_id: number;
  created_by: number;
  event_title: string;
  activity_type: string;
  description: string;
  event_date: string;
  event_time: string;
  state: string;
  district: string;
  city_or_village: string;
  venue: string;
  latitude: number | null;
  longitude: number | null;
  location_source: "device_gps" | "manual_entry" | "unset";
  gps_accuracy: number | null;
  participant_count: number;
  pads_distributed_planned: number;
  logged_attendance_total: number;
  unique_beneficiaries_total: number;
  pads_distributed_total: number;
  evidence_count: number;
  notes: string | null;
  status: "DRAFT" | "PENDING" | "APPROVED" | "REJECTED";
  rejection_reason: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  attendance_id: number;
  activity_id: number;
  attendees_recorded: number;
  is_unique_beneficiary: boolean;
  is_minor_group: boolean;
  participant_name: string | null;
  phone_number: string | null;
  photograph_url: string | null;
  consent_status: "anonymous_aggregate" | "consented" | "not_provided";
  attendance_date: string;
  created_at: string;
}

export interface DistributionRecord {
  distribution_id: number;
  activity_id: number;
  pads_distributed: number;
  participant_count: number;
  distribution_date: string;
  notes: string | null;
  created_at: string;
}

export interface EvidenceItem {
  evidence_id: number;
  activity_id?: number;
  file_name: string;
  file_type: string;
  file_size: number;
  captured_at?: string | null;
  uploaded_at: string;
  download_url: string;
}

export interface VerificationLogItem {
  verification_id: number;
  activity_id?: number;
  government_id: number;
  reviewer_name?: string;
  previous_status: string;
  updated_status: string;
  remarks: string | null;
  verified_at: string;
}

export interface NgoActivityDetail extends NgoActivity {
  attendance_records: AttendanceRecord[];
  distribution_records: DistributionRecord[];
  evidence_items: EvidenceItem[];
  verification_logs: VerificationLogItem[];
}

export interface NgoProfile {
  ngo_id: number;
  ngo_name: string;
  registration_number: string;
  email: string;
  phone: string;
  state: string;
  district: string;
  address: string;
  verification_status: string;
  worker_name: string;
  worker_email: string;
}

export interface NgoDashboardResponse {
  ngo_name: string;
  total_activities: number;
  draft_activities: number;
  pending_activities: number;
  approved_activities: number;
  rejected_activities: number;
  total_participant_attendances: number;
  total_unique_beneficiaries: number;
  total_sanitary_pads_distributed: number;
  recent_activities: NgoActivity[];
  activity_trends: {
    period: string;
    activities_count: number;
    attendances_count: number;
    pads_distributed: number;
  }[];
}

export interface GovNgoSummary {
  ngo_id: number;
  ngo_name: string;
  registration_number: string;
  email: string;
  phone: string;
  state: string;
  district: string;
  address: string;
  verification_status: string;
  total_submitted_activities: number;
  approved_activities: number;
  pending_activities: number;
  total_approved_participants: number;
  total_approved_pads: number;
}

export interface GovActivitySummary {
  activity_id: number;
  ngo_id: number;
  ngo_name: string;
  event_title: string;
  activity_type: string;
  description: string;
  event_date: string;
  event_time: string;
  state: string;
  district: string;
  city_or_village: string;
  venue: string;
  latitude: number | null;
  longitude: number | null;
  location_source: string;
  gps_accuracy: number | null;
  participant_count: number;
  unique_beneficiaries_total: number;
  pads_distributed_total: number;
  evidence_count: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejection_reason: string | null;
  submitted_at: string | null;
}

export interface GovActivityDetail extends GovActivitySummary {
  notes: string | null;
  evidence_items: EvidenceItem[];
  verification_logs: VerificationLogItem[];
}

export interface DistrictCoverageItem {
  district: string;
  submitted_activities: number;
  approved_activities: number;
  pending_activities: number;
  approved_participants: number;
  approved_pads_distributed: number;
}

export interface TrendSeriesItem {
  period: string;
  submitted_activities: number;
  approved_activities: number;
  participant_attendances: number;
  pads_distributed: number;
}

export interface GovDashboardResponse {
  jurisdiction_state: string;
  jurisdiction_district: string | null;
  total_registered_ngos: number;
  total_submitted_activities: number;
  approved_activities: number;
  pending_activities: number;
  rejected_activities: number;
  approved_participant_attendances: number;
  unverified_participant_attendances: number;
  approved_sanitary_pads_distributed: number;
  unverified_sanitary_pads_distributed: number;
  district_coverage: DistrictCoverageItem[];
  recent_activities: GovActivitySummary[];
  activity_trends: TrendSeriesItem[];
}

export interface GovReportResponse {
  granularity: string;
  total_activities: number;
  approved_activities: number;
  total_participants: number;
  average_participants_per_activity: number;
  total_pads_distributed: number;
  by_district: DistrictCoverageItem[];
  by_category: {
    activity_type: string;
    total_activities: number;
    approved_activities: number;
    total_participants: number;
    total_pads_distributed: number;
  }[];
  timeline: TrendSeriesItem[];
  rows: GovActivitySummary[];
}
