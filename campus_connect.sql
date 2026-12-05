-- Campus Connect — University of the Punjab, Pothohar Campus (Gujar Khan)
-- Compatible with XAMPP MySQL / MariaDB (phpMyAdmin)
-- Note: The Node.js server (server.ts) also creates this database and tables automatically on startup.

CREATE DATABASE IF NOT EXISTS `campus_connect`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `campus_connect`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `events` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `event_date` VARCHAR(20) NOT NULL,
  `event_time` VARCHAR(20) NOT NULL,
  `venue` VARCHAR(160) NOT NULL,
  `description` TEXT NOT NULL,
  `deadline` VARCHAR(20) NOT NULL,
  `participant_limit` INT NOT NULL,
  `image` VARCHAR(500) NOT NULL DEFAULT '',
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_events_date` (`event_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `registrations` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `event_id` VARCHAR(64) NOT NULL,
  `first_name` VARCHAR(60) NOT NULL,
  `last_name` VARCHAR(60) NOT NULL,
  `email` VARCHAR(190) NOT NULL DEFAULT '',
  `phone` VARCHAR(30) NOT NULL,
  `department` ENUM('IT', 'Law') NOT NULL,
  `roll_number` VARCHAR(40) NOT NULL,
  `semester` TINYINT NOT NULL,
  `notes` VARCHAR(255) NOT NULL DEFAULT '',
  `status` ENUM('confirmed', 'cancel_requested', 'cancelled') NOT NULL DEFAULT 'confirmed',
  `registration_date` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reg_event` (`event_id`),
  KEY `idx_reg_user` (`user_id`),
  CONSTRAINT `fk_reg_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feedback` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(64) NOT NULL,
  `user_name` VARCHAR(100) NOT NULL,
  `event_id` VARCHAR(64) NOT NULL,
  `rating` TINYINT NOT NULL,
  `comments` TEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_fb_event` (`event_id`),
  KEY `idx_fb_user` (`user_id`),
  CONSTRAINT `fk_fb_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notices` (
  `id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `date` VARCHAR(20) NOT NULL,
  `summary` TEXT NOT NULL,
  `author` VARCHAR(120) NOT NULL,
  `pinned` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_notices_date` (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `messages` (
  `id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `subject` VARCHAR(160) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('unread', 'resolved') NOT NULL DEFAULT 'unread',
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
