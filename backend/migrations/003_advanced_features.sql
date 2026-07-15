-- ============================================================
-- LuxStay ERP — Migration 003: Advanced features
-- Run AFTER luxstay.sql. Idempotent where possible.
--   mysql -u root -p luxstay < migrations/003_advanced_features.sql
-- ============================================================

-- ── 1. Booking-level (advance) payments ─────────────────────
-- Allow a payment to be tied to a booking BEFORE the final invoice
-- exists (advance / partial payments collected during the stay).
ALTER TABLE `payments`
  MODIFY `invoice_id` INT(10) UNSIGNED NULL;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payments' AND COLUMN_NAME = 'booking_id');
SET @sql := IF(@col = 0,
  'ALTER TABLE `payments` ADD COLUMN `booking_id` INT(10) UNSIGNED NULL AFTER `invoice_id`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── 2. Guest ID — front + back document images ──────────────
-- `id_doc_url` already exists (front). Add the back side.
SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'guests' AND COLUMN_NAME = 'id_doc_back_url');
SET @sql := IF(@col = 0,
  'ALTER TABLE `guests` ADD COLUMN `id_doc_back_url` VARCHAR(500) NULL AFTER `id_doc_url`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── 3. RBAC updates ─────────────────────────────────────────
-- Chef (role 6): full inventory management. Already has inventory
-- view(18) + edit(20); add create(19) so chef can ADD stock/items.
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`) VALUES
  (6, 19);

-- Receptionist (role 3): allow posting guest food orders (room
-- service) to the folio. Add restaurant view(13), create(14),
-- and kitchen view(16) so they can see order status.
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`) VALUES
  (3, 13),
  (3, 14),
  (3, 16);

-- (Owner already bypasses every check in code; Manager already has
--  full staff + role management via permissions 21-23.)
