-- FemSense AI — Complete Authoritative MySQL Schema (Databases A & B)
-- Kept synchronized with SQLAlchemy ORM models and Alembic migrations.
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci

-- ============================================================================
-- DATABASE A: femsense_health (Strictly Isolated Personal Health Records)
-- ============================================================================
USE `femsense_health`;

CREATE TABLE IF NOT EXISTS `users` (
  `user_id` BIGINT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `is_synthetic_demo` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `health_sessions` (
  `session_id` CHAR(36) NOT NULL,
  `user_id` BIGINT NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`session_id`),
  KEY `ix_health_sessions_user_id` (`user_id`),
  CONSTRAINT `fk_health_sessions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `health_profiles` (
  `profile_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `age` INT NOT NULL,
  `height_cm` DECIMAL(5,2) NOT NULL,
  `weight_kg` DECIMAL(5,2) NOT NULL,
  `bmi` DECIMAL(5,2) NOT NULL,
  `blood_group` VARCHAR(10) NULL,
  `age_at_first_menstruation` INT NULL,
  `medical_history` TEXT NULL,
  `previously_diagnosed_conditions` TEXT NULL,
  `hormonal_medication` TINYINT(1) NOT NULL DEFAULT 0,
  `pregnancy_possibility` ENUM('no', 'yes', 'unsure') NOT NULL DEFAULT 'no',
  `is_synthetic_adolescent_case` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`profile_id`),
  UNIQUE KEY `uq_health_profiles_user_id` (`user_id`),
  CONSTRAINT `chk_profile_age` CHECK (`age` BETWEEN 12 AND 48),
  CONSTRAINT `chk_profile_height` CHECK (`height_cm` BETWEEN 100.00 AND 230.00),
  CONSTRAINT `chk_profile_weight` CHECK (`weight_kg` BETWEEN 25.00 AND 250.00),
  CONSTRAINT `chk_profile_menarche` CHECK (`age_at_first_menstruation` IS NULL OR `age_at_first_menstruation` BETWEEN 7 AND 25),
  CONSTRAINT `fk_health_profiles_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `menstrual_cycles` (
  `cycle_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `period_start_date` DATE NOT NULL,
  `period_end_date` DATE NULL,
  `cycle_length_days` INT NULL,
  `bleeding_duration_days` INT NULL,
  `flow_intensity` ENUM('Light', 'Moderate', 'Heavy') NOT NULL,
  `pain_severity` INT NOT NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cycle_id`),
  KEY `ix_cycles_user_start` (`user_id`, `period_start_date`),
  CONSTRAINT `chk_cycle_pain` CHECK (`pain_severity` BETWEEN 0 AND 10),
  CONSTRAINT `chk_cycle_dates` CHECK (`period_end_date` IS NULL OR `period_end_date` >= `period_start_date`),
  CONSTRAINT `fk_menstrual_cycles_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `symptom_logs` (
  `symptom_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `symptom_name` VARCHAR(120) NOT NULL,
  `symptom_status` ENUM('present', 'absent', 'unknown') NOT NULL,
  `severity` ENUM('none', 'mild', 'moderate', 'severe') NOT NULL DEFAULT 'mild',
  `duration` VARCHAR(80) NULL,
  `recorded_date` DATE NOT NULL,
  `clinical_context` JSON NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`symptom_id`),
  KEY `ix_symptoms_user_date` (`user_id`, `recorded_date`),
  CONSTRAINT `fk_symptom_logs_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `health_assessments` (
  `assessment_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `assessment_status` VARCHAR(40) NOT NULL,
  `overall_concern` VARCHAR(50) NOT NULL,
  `summary` TEXT NOT NULL,
  `possible_conditions` JSON NOT NULL,
  `supporting_symptoms` JSON NOT NULL,
  `missing_information` JSON NOT NULL,
  `warning_signs` JSON NOT NULL,
  `medical_sources` JSON NOT NULL,
  `next_step` TEXT NOT NULL,
  `disclaimer` TEXT NOT NULL,
  `llm_provider` VARCHAR(50) NOT NULL,
  `llm_model` VARCHAR(100) NOT NULL,
  `knowledge_base_version` VARCHAR(60) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`assessment_id`),
  KEY `ix_assessments_user_created` (`user_id`, `created_at`),
  CONSTRAINT `fk_health_assessments_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consent_records` (
  `consent_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `consent_type` VARCHAR(80) NOT NULL,
  `consent_status` ENUM('granted', 'revoked') NOT NULL,
  `consent_version` VARCHAR(40) NOT NULL,
  `granted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `revoked_at` DATETIME NULL,
  PRIMARY KEY (`consent_id`),
  KEY `ix_consent_user_type` (`user_id`, `consent_type`),
  CONSTRAINT `fk_consent_records_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `health_audit_logs` (
  `audit_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NULL,
  `action` VARCHAR(100) NOT NULL,
  `resource_type` VARCHAR(80) NOT NULL,
  `resource_id` VARCHAR(80) NULL,
  `details` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`audit_id`),
  KEY `ix_health_audit_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DATABASE B: femsense_welfare (Public Health, NGO & Government Monitoring)
-- ============================================================================
USE `femsense_welfare`;

CREATE TABLE IF NOT EXISTS `ngo_profiles` (
  `ngo_id` BIGINT NOT NULL AUTO_INCREMENT,
  `ngo_name` VARCHAR(200) NOT NULL,
  `registration_number` VARCHAR(100) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `state` VARCHAR(100) NOT NULL,
  `district` VARCHAR(100) NOT NULL,
  `address` TEXT NOT NULL,
  `verification_status` ENUM('PENDING', 'VERIFIED', 'SUSPENDED') NOT NULL DEFAULT 'VERIFIED',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`ngo_id`),
  UNIQUE KEY `uq_ngo_registration_number` (`registration_number`),
  KEY `ix_ngo_state_district` (`state`, `district`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ngo_accounts` (
  `account_id` BIGINT NOT NULL AUTO_INCREMENT,
  `ngo_id` BIGINT NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`account_id`),
  UNIQUE KEY `uq_ngo_accounts_email` (`email`),
  KEY `ix_ngo_accounts_ngo_id` (`ngo_id`),
  CONSTRAINT `fk_ngo_accounts_ngo`
    FOREIGN KEY (`ngo_id`) REFERENCES `ngo_profiles` (`ngo_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `government_accounts` (
  `government_id` BIGINT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `department` VARCHAR(180) NOT NULL,
  `designation` VARCHAR(150) NOT NULL,
  `assigned_state` VARCHAR(100) NOT NULL,
  `assigned_district` VARCHAR(100) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`government_id`),
  UNIQUE KEY `uq_government_accounts_email` (`email`),
  KEY `ix_gov_jurisdiction` (`assigned_state`, `assigned_district`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `welfare_sessions` (
  `session_id` CHAR(36) NOT NULL,
  `role` ENUM('NGO', 'GOVERNMENT') NOT NULL,
  `account_ref_id` BIGINT NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`session_id`),
  KEY `ix_welfare_sessions_ref` (`role`, `account_ref_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `activities` (
  `activity_id` BIGINT NOT NULL AUTO_INCREMENT,
  `ngo_id` BIGINT NOT NULL,
  `created_by` BIGINT NOT NULL,
  `event_title` VARCHAR(200) NOT NULL,
  `activity_type` ENUM(
    'Menstrual awareness session',
    'Sanitary pad distribution',
    'Hygiene awareness workshop',
    'Community outreach programme',
    'School awareness programme'
  ) NOT NULL,
  `description` TEXT NOT NULL,
  `event_date` DATE NOT NULL,
  `event_time` TIME NOT NULL,
  `state` VARCHAR(100) NOT NULL,
  `district` VARCHAR(100) NOT NULL,
  `city_or_village` VARCHAR(150) NOT NULL,
  `venue` VARCHAR(200) NOT NULL,
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `location_source` ENUM('device_gps', 'manual_entry', 'unset') NOT NULL DEFAULT 'unset',
  `gps_accuracy` DECIMAL(8,2) NULL,
  `participant_count` INT NOT NULL DEFAULT 0,
  `pads_distributed_planned` INT NOT NULL DEFAULT 0,
  `notes` TEXT NULL,
  `status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
  `rejection_reason` TEXT NULL,
  `submitted_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`activity_id`),
  KEY `ix_activities_ngo_status` (`ngo_id`, `status`),
  KEY `ix_activities_geo_date` (`state`, `district`, `event_date`),
  KEY `ix_activities_status_date` (`status`, `event_date`),
  CONSTRAINT `chk_activity_participants` CHECK (`participant_count` >= 0),
  CONSTRAINT `chk_activity_pads_planned` CHECK (`pads_distributed_planned` >= 0),
  CONSTRAINT `fk_activities_ngo`
    FOREIGN KEY (`ngo_id`) REFERENCES `ngo_profiles` (`ngo_id`),
  CONSTRAINT `fk_activities_creator`
    FOREIGN KEY (`created_by`) REFERENCES `ngo_accounts` (`account_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `attendance` (
  `attendance_id` BIGINT NOT NULL AUTO_INCREMENT,
  `activity_id` BIGINT NOT NULL,
  `attendees_recorded` INT NOT NULL DEFAULT 1,
  `is_unique_beneficiary` TINYINT(1) NOT NULL DEFAULT 1,
  `is_minor_group` TINYINT(1) NOT NULL DEFAULT 0,
  `participant_name` VARCHAR(150) NULL,
  `phone_number` VARCHAR(30) NULL,
  `photograph_url` VARCHAR(500) NULL,
  `consent_status` ENUM('anonymous_aggregate', 'consented', 'not_provided') NOT NULL DEFAULT 'anonymous_aggregate',
  `attendance_date` DATE NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`attendance_id`),
  KEY `ix_attendance_activity` (`activity_id`),
  CONSTRAINT `chk_attendance_count` CHECK (`attendees_recorded` >= 1),
  CONSTRAINT `fk_attendance_activity`
    FOREIGN KEY (`activity_id`) REFERENCES `activities` (`activity_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `distribution_records` (
  `distribution_id` BIGINT NOT NULL AUTO_INCREMENT,
  `activity_id` BIGINT NOT NULL,
  `pads_distributed` INT NOT NULL,
  `participant_count` INT NOT NULL,
  `distribution_date` DATE NOT NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`distribution_id`),
  KEY `ix_distribution_activity` (`activity_id`),
  CONSTRAINT `chk_dist_pads` CHECK (`pads_distributed` >= 0),
  CONSTRAINT `chk_dist_participants` CHECK (`participant_count` >= 0),
  CONSTRAINT `fk_distribution_activity`
    FOREIGN KEY (`activity_id`) REFERENCES `activities` (`activity_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `evidence` (
  `evidence_id` BIGINT NOT NULL AUTO_INCREMENT,
  `activity_id` BIGINT NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(500) NOT NULL,
  `file_type` VARCHAR(80) NOT NULL,
  `file_size` BIGINT NOT NULL,
  `captured_at` DATETIME NULL,
  `uploaded_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`evidence_id`),
  KEY `ix_evidence_activity` (`activity_id`),
  CONSTRAINT `chk_evidence_size` CHECK (`file_size` > 0),
  CONSTRAINT `fk_evidence_activity`
    FOREIGN KEY (`activity_id`) REFERENCES `activities` (`activity_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `verification_logs` (
  `verification_id` BIGINT NOT NULL AUTO_INCREMENT,
  `activity_id` BIGINT NOT NULL,
  `government_id` BIGINT NOT NULL,
  `previous_status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL,
  `updated_status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL,
  `remarks` TEXT NULL,
  `verified_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`verification_id`),
  KEY `ix_verification_activity` (`activity_id`, `verified_at`),
  CONSTRAINT `fk_verification_activity`
    FOREIGN KEY (`activity_id`) REFERENCES `activities` (`activity_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_verification_gov`
    FOREIGN KEY (`government_id`) REFERENCES `government_accounts` (`government_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `welfare_audit_logs` (
  `audit_id` BIGINT NOT NULL AUTO_INCREMENT,
  `actor_role` ENUM('NGO', 'GOVERNMENT', 'SYSTEM') NOT NULL,
  `actor_id` BIGINT NULL,
  `action` VARCHAR(100) NOT NULL,
  `resource_type` VARCHAR(80) NOT NULL,
  `resource_id` VARCHAR(80) NULL,
  `details` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`audit_id`),
  KEY `ix_welfare_audit_actor` (`actor_role`, `actor_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
