-- database/skillconnect.sql
CREATE DATABASE IF NOT EXISTS `skillconnect` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `skillconnect`;

-- 1. Users Table
CREATE TABLE `users` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `uuid` CHAR(36) NOT NULL UNIQUE DEFAULT (UUID()),
  `full_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `phone` VARCHAR(20) NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `location` VARCHAR(100) NULL,
  `latitude` DECIMAL(10, 8) NULL,
  `longitude` DECIMAL(11, 8) NULL,
  `profile_image` VARCHAR(255) DEFAULT 'assets/images/default-avatar.png',
  `bio` TEXT NULL,
  `role` ENUM('user', 'admin') DEFAULT 'user',
  `status` ENUM('active', 'inactive', 'banned') DEFAULT 'active',
  `email_verified` BOOLEAN DEFAULT FALSE,
  `verification_token` VARCHAR(100) NULL,
  `verification_token_expires` DATETIME NULL,
  `reset_token` VARCHAR(100) NULL,
  `reset_token_expires` DATETIME NULL,
  `last_login` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_email` (`email`),
  INDEX `idx_location` (`location`)
) ENGINE=InnoDB;

-- 2. Skill Categories
CREATE TABLE `skill_categories` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `slug` VARCHAR(120) NOT NULL UNIQUE,
  `icon` VARCHAR(50) NULL,
  `description` TEXT NULL,
  `parent_id` INT UNSIGNED NULL,
  `sort_order` INT DEFAULT 0,
  `is_active` BOOLEAN DEFAULT TRUE,
  FOREIGN KEY (`parent_id`) REFERENCES `skill_categories`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 3. User Skills (What I Teach / What I Want to Learn)
CREATE TABLE `user_skills` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NOT NULL,
  `skill_name` VARCHAR(150) NOT NULL,
  `proficiency` ENUM('beginner', 'intermediate', 'advanced', 'expert') DEFAULT 'intermediate',
  `type` ENUM('teach', 'learn') NOT NULL,
  `description` TEXT NULL,
  `experience_years` TINYINT UNSIGNED DEFAULT 0,
  `is_active` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`category_id`) REFERENCES `skill_categories`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_user_skill_type` (`user_id`, `skill_name`, `type`)
) ENGINE=InnoDB;

-- 4. Teaching Listings (Detailed Offers)
CREATE TABLE `teaching_listings` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `teacher_id` INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `method` ENUM('one-to-one', 'group', 'online', 'offline', 'hybrid') NOT NULL,
  `level` ENUM('beginner', 'intermediate', 'advanced') DEFAULT 'beginner',
  `price_type` ENUM('free', 'paid', 'exchange', 'negotiable') DEFAULT 'free',
  `price_amount` DECIMAL(10, 2) DEFAULT 0.00,
  `currency` VARCHAR(3) DEFAULT 'INR',
  `session_duration_minutes` INT UNSIGNED DEFAULT 60,
  `max_learners` INT UNSIGNED DEFAULT 1,
  `available_days` JSON NULL, -- ["Mon", "Wed", "Fri"]
  `available_time_start` TIME NULL,
  `available_time_end` TIME NULL,
  `language` VARCHAR(50) DEFAULT 'English',
  `location` VARCHAR(200) NULL,
  `latitude` DECIMAL(10, 8) NULL,
  `longitude` DECIMAL(11, 8) NULL,
  `is_online` BOOLEAN DEFAULT TRUE,
  `resources` JSON NULL, -- [{"type": "pdf", "url": "..."}]
  `status` ENUM('draft', 'published', 'paused', 'archived') DEFAULT 'draft',
  `views` INT UNSIGNED DEFAULT 0,
  `rating_avg` DECIMAL(3, 2) DEFAULT 0.00,
  `rating_count` INT UNSIGNED DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`teacher_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`category_id`) REFERENCES `skill_categories`(`id`) ON DELETE CASCADE,
  INDEX `idx_teacher_status` (`teacher_id`, `status`),
  INDEX `idx_category_location` (`category_id`, `location`)
) ENGINE=InnoDB;

-- 5. Learning Requests
CREATE TABLE `learning_requests` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `learner_id` INT UNSIGNED NOT NULL,
  `listing_id` INT UNSIGNED NOT NULL,
  `teacher_id` INT UNSIGNED NOT NULL,
  `message` TEXT NULL,
  `preferred_schedule` JSON NULL,
  `status` ENUM('pending', 'accepted', 'rejected', 'cancelled', 'completed') DEFAULT 'pending',
  `responded_at` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`learner_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`listing_id`) REFERENCES `teaching_listings`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`teacher_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_learner_status` (`learner_id`, `status`),
  INDEX `idx_teacher_status` (`teacher_id`, `status`)
) ENGINE=InnoDB;

-- 6. Skill Exchange Requests (The Highlight Feature)
CREATE TABLE `skill_exchanges` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `initiator_id` INT UNSIGNED NOT NULL,
  `recipient_id` INT UNSIGNED NOT NULL,
  `initiator_teaches_id` INT UNSIGNED NOT NULL, -- FK to user_skills (type=teach)
  `initiator_wants_id` INT UNSIGNED NOT NULL,   -- FK to user_skills (type=learn)
  `recipient_teaches_id` INT UNSIGNED NULL,     -- Matched skill recipient teaches
  `recipient_wants_id` INT UNSIGNED NULL,       -- Matched skill recipient wants
  `status` ENUM('proposed', 'matched', 'accepted', 'rejected', 'cancelled', 'active', 'completed') DEFAULT 'proposed',
  `match_score` DECIMAL(5, 2) DEFAULT 0.00,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`initiator_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`recipient_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_initiator` (`initiator_id`, `status`),
  INDEX `idx_recipient` (`recipient_id`, `status`)
) ENGINE=InnoDB;

-- 7. Learning Sessions (Scheduled Meetings)
CREATE TABLE `learning_sessions` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `request_id` INT UNSIGNED NULL, -- Link to learning_requests
  `exchange_id` INT UNSIGNED NULL, -- Link to skill_exchanges
  `teacher_id` INT UNSIGNED NOT NULL,
  `learner_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `session_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `timezone` VARCHAR(50) DEFAULT 'Asia/Kolkata',
  `meeting_link` VARCHAR(500) NULL, -- Zoom/Meet/Jitsi
  `location` VARCHAR(200) NULL, -- Physical address if offline
  `status` ENUM('scheduled', 'in-progress', 'completed', 'cancelled', 'no-show') DEFAULT 'scheduled',
  `notes_teacher` TEXT NULL,
  `notes_learner` TEXT NULL,
  `recording_url` VARCHAR(500) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`request_id`) REFERENCES `learning_requests`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`exchange_id`) REFERENCES `skill_exchanges`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`teacher_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`learner_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_teacher_date` (`teacher_id`, `session_date`),
  INDEX `idx_learner_date` (`learner_id`, `session_date`)
) ENGINE=InnoDB;

-- 8. Reviews & Ratings
CREATE TABLE `reviews` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `session_id` INT UNSIGNED NOT NULL,
  `reviewer_id` INT UNSIGNED NOT NULL,
  `reviewee_id` INT UNSIGNED NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL CHECK (`rating` BETWEEN 1 AND 5),
  `review_text` TEXT NULL,
  `criteria` JSON NULL, -- {"teaching": 5, "communication": 4, "helpfulness": 5}
  `is_public` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`session_id`) REFERENCES `learning_sessions`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`reviewer_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`reviewee_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_session_reviewer` (`session_id`, `reviewer_id`)
) ENGINE=InnoDB;

-- 9. Conversations & Messages
CREATE TABLE `conversations` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `type` ENUM('direct', 'group') DEFAULT 'direct',
  `title` VARCHAR(200) NULL,
  `created_by` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `conversation_participants` (
  `conversation_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `role` ENUM('admin', 'member') DEFAULT 'member',
  `last_read_at` TIMESTAMP NULL,
  `joined_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`conversation_id`, `user_id`),
  FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `messages` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `conversation_id` INT UNSIGNED NOT NULL,
  `sender_id` INT UNSIGNED NOT NULL,
  `content` TEXT NOT NULL,
  `type` ENUM('text', 'image', 'file', 'system', 'session_invite') DEFAULT 'text',
  `metadata` JSON NULL, -- {file_url, file_name, session_id}
  `is_deleted` BOOLEAN DEFAULT FALSE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`sender_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_convo_created` (`conversation_id`, `created_at`)
) ENGINE=InnoDB;

-- 10. Notifications
CREATE TABLE `notifications` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `type` VARCHAR(50) NOT NULL, -- 'new_request', 'request_accepted', 'message', 'session_reminder', 'review', 'exchange_match'
  `title` VARCHAR(200) NOT NULL,
  `body` TEXT NULL,
  `reference_id` INT UNSIGNED NULL, -- ID of request, session, message, etc.
  `reference_type` VARCHAR(50) NULL,
  `is_read` BOOLEAN DEFAULT FALSE,
  `action_url` VARCHAR(500) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_read` (`user_id`, `is_read`)
) ENGINE=InnoDB;

-- 11. Community Posts
CREATE TABLE `community_posts` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NULL,
  `title` VARCHAR(255) NOT NULL,
  `content` TEXT NOT NULL,
  `type` ENUM('question', 'resource', 'discussion', 'project', 'announcement') DEFAULT 'discussion',
  `tags` JSON NULL,
  `views` INT UNSIGNED DEFAULT 0,
  `likes_count` INT UNSIGNED DEFAULT 0,
  `comments_count` INT UNSIGNED DEFAULT 0,
  `is_pinned` BOOLEAN DEFAULT FALSE,
  `is_approved` BOOLEAN DEFAULT TRUE,
  `status` ENUM('published', 'draft', 'archived', 'reported') DEFAULT 'published',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`category_id`) REFERENCES `skill_categories`(`id`) ON DELETE SET NULL,
  INDEX `idx_user_status` (`user_id`, `status`),
  FULLTEXT INDEX `ft_search` (`title`, `content`)
) ENGINE=InnoDB;

CREATE TABLE `post_comments` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `parent_id` INT UNSIGNED NULL,
  `content` TEXT NOT NULL,
  `likes_count` INT UNSIGNED DEFAULT 0,
  `is_approved` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`post_id`) REFERENCES `community_posts`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`parent_id`) REFERENCES `post_comments`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `post_likes` (
  `post_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`post_id`, `user_id`),
  FOREIGN KEY (`post_id`) REFERENCES `community_posts`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Learning Resources
CREATE TABLE `learning_resources` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `type` ENUM('pdf', 'video', 'link', 'document', 'code', 'other') NOT NULL,
  `file_url` VARCHAR(500) NULL,
  `file_size` BIGINT UNSIGNED NULL,
  `file_type` VARCHAR(100) NULL,
  `external_url` VARCHAR(500) NULL,
  `tags` JSON NULL,
  `downloads` INT UNSIGNED DEFAULT 0,
  `is_public` BOOLEAN DEFAULT TRUE,
  `status` ENUM('published', 'pending', 'rejected') DEFAULT 'published',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`category_id`) REFERENCES `skill_categories`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13. Saved Items & Reports
CREATE TABLE `saved_items` (
  `user_id` INT UNSIGNED NOT NULL,
  `item_type` ENUM('listing', 'user', 'resource', 'post') NOT NULL,
  `item_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `item_type`, `item_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `reports` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `reporter_id` INT UNSIGNED NOT NULL,
  `reported_type` ENUM('user', 'listing', 'post', 'comment', 'resource', 'message') NOT NULL,
  `reported_id` INT UNSIGNED NOT NULL,
  `reason` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  `status` ENUM('pending', 'reviewed', 'resolved', 'dismissed') DEFAULT 'pending',
  `admin_id` INT UNSIGNED NULL,
  `admin_notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` DATETIME NULL,
  FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 14. Admin Users (Separate table for stricter control)
CREATE TABLE `admin_users` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT UNSIGNED NOT NULL UNIQUE,
  `permissions` JSON NOT NULL, -- ["users.manage", "listings.moderate", "analytics.view"]
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. Achievements & Badges (Gamification)
CREATE TABLE `badges` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(50) NOT NULL UNIQUE,
  `name` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  `icon` VARCHAR(100) NULL,
  `criteria` JSON NOT NULL, -- { "type": "sessions_completed", "count": 10 }
  `rarity` ENUM('common', 'rare', 'epic', 'legendary') DEFAULT 'common'
) ENGINE=InnoDB;

CREATE TABLE `user_badges` (
  `user_id` INT UNSIGNED NOT NULL,
  `badge_id` INT UNSIGNED NOT NULL,
  `earned_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `badge_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`badge_id`) REFERENCES `badges`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Seed Categories
INSERT INTO `skill_categories` (`name`, `slug`, `icon`, `description`) VALUES
('Programming & Technology', 'programming-technology', 'code', 'Software development, coding, DevOps'),
('Web Development', 'web-development', 'globe', 'Frontend, Backend, Fullstack, CMS'),
('Graphic Design', 'graphic-design', 'palette', 'UI/UX, Branding, Illustration'),
('Video & Animation', 'video-animation', 'film', 'Editing, Motion Graphics, 3D'),
('Photography', 'photography', 'camera', 'Portrait, Landscape, Editing'),
('Languages & Communication', 'languages-communication', 'message-square', 'English, Public Speaking, Writing'),
('Digital Marketing', 'digital-marketing', 'trending-up', 'SEO, Social Media, Ads, Analytics'),
('Music & Audio', 'music-audio', 'music', 'Instruments, Production, Singing'),
('Cooking & Culinary', 'cooking-culinary', 'chef-hat', 'Recipes, Baking, Nutrition'),
('Crafts & DIY', 'crafts-diy', 'hammer', 'Tailoring, Woodworking, Handicrafts'),
('Business & Entrepreneurship', 'business-entrepreneurship', 'briefcase', 'Startups, Finance, Strategy'),
('Personal Development', 'personal-development', 'brain', 'Productivity, Leadership, Mindfulness'),
('Academic Tutoring', 'academic-tutoring', 'book-open', 'Math, Science, Exam Prep'),
('Health & Fitness', 'health-fitness', 'heart', 'Yoga, Training, Wellness');