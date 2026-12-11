# Entity Relationship Diagrams — FemSense AI

Database A (`femsense_health`) and Database B (`femsense_welfare`) are intentionally decoupled with zero cross-database foreign keys.

## Database A: `femsense_health`

```mermaid
erDiagram
  users ||--o{ health_sessions : "has"
  users ||--o| health_profiles : "owns"
  users ||--o{ menstrual_cycles : "logs"
  users ||--o{ symptom_logs : "records"
  users ||--o{ health_assessments : "receives"
  users ||--o{ consent_records : "grants"

  users {
    bigint user_id PK
    varchar full_name
    varchar email UK
    varchar password_hash
    boolean is_active
    boolean is_synthetic_demo
    datetime created_at
    datetime updated_at
  }
  health_profiles {
    bigint profile_id PK
    bigint user_id FK,UK
    int age
    decimal height_cm
    decimal weight_kg
    decimal bmi
    varchar blood_group
    int age_at_first_menstruation
    boolean hormonal_medication
    enum pregnancy_possibility
    boolean is_synthetic_adolescent_case
  }
  menstrual_cycles {
    bigint cycle_id PK
    bigint user_id FK
    date period_start_date
    date period_end_date
    int cycle_length_days
    int bleeding_duration_days
    enum flow_intensity
    int pain_severity
  }
  symptom_logs {
    bigint symptom_id PK
    bigint user_id FK
    varchar symptom_name
    enum symptom_status
    enum severity
    varchar duration
    date recorded_date
    json clinical_context
  }
  health_assessments {
    bigint assessment_id PK
    bigint user_id FK
    varchar assessment_status
    varchar overall_concern
    text summary
    json possible_conditions
    json supporting_symptoms
    json missing_information
    json warning_signs
    json medical_sources
    varchar llm_provider
    varchar llm_model
    varchar knowledge_base_version
  }
  consent_records {
    bigint consent_id PK
    bigint user_id FK
    varchar consent_type
    enum consent_status
    varchar consent_version
    datetime granted_at
    datetime revoked_at
  }
```

## Database B: `femsense_welfare`

```mermaid
erDiagram
  ngo_profiles ||--o{ ngo_accounts : "employs"
  ngo_profiles ||--o{ activities : "conducts"
  ngo_accounts ||--o{ activities : "creates"
  activities ||--o{ attendance : "records"
  activities ||--o{ distribution_records : "logs"
  activities ||--o{ evidence : "attaches"
  activities ||--o{ verification_logs : "tracks"
  government_accounts ||--o{ verification_logs : "reviews"

  ngo_profiles {
    bigint ngo_id PK
    varchar ngo_name
    varchar registration_number UK
    varchar state
    varchar district
    enum verification_status
  }
  ngo_accounts {
    bigint account_id PK
    bigint ngo_id FK
    varchar full_name
    varchar email UK
    varchar password_hash
    boolean is_active
  }
  government_accounts {
    bigint government_id PK
    varchar full_name
    varchar email UK
    varchar department
    varchar designation
    varchar assigned_state
    varchar assigned_district
  }
  activities {
    bigint activity_id PK
    bigint ngo_id FK
    bigint created_by FK
    varchar event_title
    enum activity_type
    date event_date
    varchar state
    varchar district
    decimal latitude
    decimal longitude
    enum location_source
    int participant_count
    enum status
  }
  attendance {
    bigint attendance_id PK
    bigint activity_id FK
    int attendees_recorded
    boolean is_unique_beneficiary
    boolean is_minor_group
    enum consent_status
    date attendance_date
  }
  distribution_records {
    bigint distribution_id PK
    bigint activity_id FK
    int pads_distributed
    int participant_count
    date distribution_date
  }
  evidence {
    bigint evidence_id PK
    bigint activity_id FK
    varchar file_name
    varchar file_path
    varchar file_type
    bigint file_size
  }
  verification_logs {
    bigint verification_id PK
    bigint activity_id FK
    bigint government_id FK
    enum previous_status
    enum updated_status
    text remarks
    datetime verified_at
  }
```
