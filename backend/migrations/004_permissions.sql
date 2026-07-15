-- ============================================================
-- LuxStay ERP — Migration 004: Per-staff permissions + Manager full access
-- Run AFTER 003_advanced_features.sql
--   mysql -u root -p luxstay < migrations/004_permissions.sql
-- ============================================================

-- ── 1. Per-user permission overrides ────────────────────────
-- When a user has custom_permissions = 1, their effective access is
-- taken from user_permissions (below) INSTEAD of their role. When 0,
-- the role's permissions apply as before.
SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'custom_permissions');
SET @sql := IF(@col = 0,
  'ALTER TABLE `users` ADD COLUMN `custom_permissions` TINYINT(1) NOT NULL DEFAULT 0 AFTER `role_id`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS `user_permissions` (
  `user_id`       INT(10) UNSIGNED NOT NULL,
  `permission_id` INT(10) UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`, `permission_id`),
  CONSTRAINT `fk_up_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_up_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ── 2. Manager = full access (every permission) ─────────────
-- Manager is role_id = 2. Give it every permission so there is no
-- restriction anywhere (the API also treats manager as all-access).
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT 2, id FROM `permissions`;
