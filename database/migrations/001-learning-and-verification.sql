USE `skillconnect`;

SET @verification_expiry_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'verification_token_expires'
);
SET @verification_expiry_ddl = IF(
  @verification_expiry_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `verification_token_expires` DATETIME NULL AFTER `verification_token`',
  'SELECT 1'
);
PREPARE verification_expiry_statement FROM @verification_expiry_ddl;
EXECUTE verification_expiry_statement;
DEALLOCATE PREPARE verification_expiry_statement;

CREATE TABLE IF NOT EXISTS `learner_profiles` (
  `user_id` INT UNSIGNED PRIMARY KEY,
  `age` TINYINT UNSIGNED NULL,
  `educational_qualification` VARCHAR(150) NULL,
  `current_skill_level` ENUM('beginner', 'intermediate', 'advanced') NOT NULL DEFAULT 'beginner',
  `preferred_learning_method` ENUM('online', 'offline', 'both') NOT NULL DEFAULT 'both',
  `available_learning_hours` DECIMAL(4, 1) NULL,
  `preferred_language` VARCHAR(80) NULL,
  `learning_goals` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_learner_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `teacher_profiles` (
  `user_id` INT UNSIGNED PRIMARY KEY,
  `educational_qualification` VARCHAR(150) NULL,
  `experience_years` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `current_skill_level` ENUM('beginner', 'intermediate', 'advanced', 'expert') NOT NULL DEFAULT 'intermediate',
  `teaching_reason` TEXT NULL,
  `teaching_topics` JSON NULL,
  `preferred_teaching_method` ENUM('online', 'offline', 'both') NOT NULL DEFAULT 'online',
  `available_teaching_hours` DECIMAL(4, 1) NULL,
  `languages` JSON NULL,
  `fee_type` ENUM('free', 'paid') NOT NULL DEFAULT 'free',
  `fee_amount` DECIMAL(10, 2) NULL,
  `verification_status` ENUM('not_submitted', 'pending_review', 'additional_info_required', 'approved', 'rejected') NOT NULL DEFAULT 'not_submitted',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_teacher_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_teacher_verification_status` (`verification_status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `teacher_applications` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `primary_skill` VARCHAR(150) NOT NULL,
  `course_or_training` VARCHAR(200) NULL,
  `training_institution` VARCHAR(200) NULL,
  `course_completed_on` DATE NULL,
  `education` VARCHAR(150) NULL,
  `experience_years` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `skill_level` ENUM('beginner', 'intermediate', 'advanced', 'expert') NOT NULL DEFAULT 'intermediate',
  `teaching_reason` TEXT NOT NULL,
  `topics` JSON NULL,
  `teaching_method` ENUM('online', 'offline', 'both') NOT NULL DEFAULT 'online',
  `available_hours` DECIMAL(4, 1) NULL,
  `languages` JSON NULL,
  `fee_type` ENUM('free', 'paid') NOT NULL DEFAULT 'free',
  `fee_amount` DECIMAL(10, 2) NULL,
  `alternative_evidence` JSON NULL,
  `manual_assessment_requested` BOOLEAN NOT NULL DEFAULT FALSE,
  `status` ENUM('pending_review', 'additional_info_required', 'approved', 'rejected') NOT NULL DEFAULT 'pending_review',
  `review_notes` TEXT NULL,
  `reviewed_by` INT UNSIGNED NULL,
  `reviewed_at` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_teacher_applications_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_teacher_applications_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  INDEX `idx_teacher_applications_status_created` (`status`, `created_at`),
  INDEX `idx_teacher_applications_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `teacher_documents` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `application_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `document_type` ENUM('certificate', 'training', 'education', 'work_experience', 'portfolio', 'other') NOT NULL DEFAULT 'other',
  `course_name` VARCHAR(200) NULL,
  `issuing_institution` VARCHAR(200) NULL,
  `certificate_id` VARCHAR(120) NULL,
  `completed_on` DATE NULL,
  `verification_url` VARCHAR(500) NULL,
  `original_name` VARCHAR(255) NOT NULL,
  `mime_type` ENUM('application/pdf', 'image/jpeg', 'image/png') NOT NULL,
  `file_size` INT UNSIGNED NOT NULL,
  `content_sha256` CHAR(64) NOT NULL,
  `file_data` MEDIUMBLOB NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_teacher_documents_application` FOREIGN KEY (`application_id`) REFERENCES `teacher_applications`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_teacher_documents_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_teacher_documents_application` (`application_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `profile_images` (
  `user_id` INT UNSIGNED PRIMARY KEY,
  `mime_type` ENUM('image/jpeg', 'image/png') NOT NULL,
  `file_data` MEDIUMBLOB NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_profile_images_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `verification_reviews` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `application_id` INT UNSIGNED NOT NULL,
  `reviewer_id` INT UNSIGNED NOT NULL,
  `action` ENUM('approved', 'rejected', 'additional_info_required') NOT NULL,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_verification_reviews_application` FOREIGN KEY (`application_id`) REFERENCES `teacher_applications`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_verification_reviews_reviewer` FOREIGN KEY (`reviewer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT,
  INDEX `idx_verification_reviews_application` (`application_id`, `created_at`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `courses` (
  `listing_id` INT UNSIGNED PRIMARY KEY,
  `learning_objectives` JSON NOT NULL,
  `prerequisites` TEXT NULL,
  `cover_image_url` VARCHAR(500) NULL,
  `duration_weeks` TINYINT UNSIGNED NULL,
  `session_count` SMALLINT UNSIGNED NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_courses_listing` FOREIGN KEY (`listing_id`) REFERENCES `teaching_listings`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `course_modules` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `course_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `resource_url` VARCHAR(500) NULL,
  `duration_minutes` SMALLINT UNSIGNED NULL,
  `sort_order` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `is_published` BOOLEAN NOT NULL DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_course_modules_course` FOREIGN KEY (`course_id`) REFERENCES `courses`(`listing_id`) ON DELETE CASCADE,
  INDEX `idx_course_modules_order` (`course_id`, `sort_order`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `enrollments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `course_id` INT UNSIGNED NOT NULL,
  `learner_id` INT UNSIGNED NOT NULL,
  `request_id` INT UNSIGNED NULL UNIQUE,
  `status` ENUM('active', 'completed', 'cancelled') NOT NULL DEFAULT 'active',
  `progress_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  `enrolled_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `completed_at` DATETIME NULL,
  CONSTRAINT `fk_enrollments_course` FOREIGN KEY (`course_id`) REFERENCES `courses`(`listing_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enrollments_learner` FOREIGN KEY (`learner_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enrollments_request` FOREIGN KEY (`request_id`) REFERENCES `learning_requests`(`id`) ON DELETE SET NULL,
  UNIQUE KEY `uk_enrollment_course_learner` (`course_id`, `learner_id`),
  INDEX `idx_enrollment_learner_status` (`learner_id`, `status`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `learning_progress` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `enrollment_id` INT UNSIGNED NOT NULL,
  `module_id` INT UNSIGNED NOT NULL,
  `status` ENUM('not_started', 'in_progress', 'completed') NOT NULL DEFAULT 'not_started',
  `completed_at` DATETIME NULL,
  `assignment_submission` TEXT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_learning_progress_enrollment` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_learning_progress_module` FOREIGN KEY (`module_id`) REFERENCES `course_modules`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_learning_progress_module` (`enrollment_id`, `module_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `job_opportunities` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `created_by` INT UNSIGNED NULL,
  `organization_name` VARCHAR(200) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `opportunity_type` ENUM('job', 'internship', 'apprenticeship', 'government_program', 'vocational_training', 'certification') NOT NULL,
  `location` VARCHAR(200) NULL,
  `eligibility` TEXT NULL,
  `required_skills` JSON NULL,
  `application_deadline` DATE NULL,
  `application_url` VARCHAR(500) NOT NULL,
  `description` TEXT NOT NULL,
  `is_published` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_job_opportunities_creator` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  INDEX `idx_job_opportunities_published_deadline` (`is_published`, `application_deadline`),
  FULLTEXT INDEX `ft_job_opportunities_search` (`organization_name`, `title`, `description`)
) ENGINE=InnoDB;

INSERT INTO `badges` (`slug`, `name`, `description`, `icon`, `criteria`, `rarity`)
VALUES ('verified-teacher', 'Verified Teacher', 'Teaching qualifications or alternative evidence reviewed by SkillConnect administrators.', 'badge-check', JSON_OBJECT('type', 'teacher_application_approved'), 'rare')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);

INSERT INTO `badges` (`slug`, `name`, `description`, `icon`, `criteria`, `rarity`)
VALUES ('course-completed', 'Course Completed', 'Completed a SkillConnect course and its published learning modules.', 'badge-check', JSON_OBJECT('type', 'course_completed'), 'common')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);
