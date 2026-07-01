-- ============================================================
-- LuxStay Hotel ERP — Complete MySQL Schema
-- Version 1.0 | All tables, indexes, FK constraints
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

CREATE DATABASE IF NOT EXISTS luxstay CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE luxstay;

-- ============================================================
-- AUTHENTICATION & USERS
-- ============================================================

CREATE TABLE roles (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          ENUM('owner','manager','receptionist','cashier','waiter','chef','housekeeping','accountant') NOT NULL UNIQUE,
  display_name  VARCHAR(50) NOT NULL,
  description   VARCHAR(255),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE permissions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  module      VARCHAR(50) NOT NULL,
  action      ENUM('view','create','edit','delete','export','approve') NOT NULL,
  description VARCHAR(255),
  UNIQUE KEY uq_module_action (module, action)
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
  role_id       INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE users (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id         INT UNSIGNED NOT NULL,
  name            VARCHAR(100) NOT NULL,
  email           VARCHAR(150) NOT NULL UNIQUE,
  phone           VARCHAR(20),
  password_hash   VARCHAR(255) NOT NULL,
  avatar_url      VARCHAR(500),
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at   TIMESTAMP NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role_id),
  INDEX idx_users_email (email),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE refresh_tokens (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  token_hash  VARCHAR(255) NOT NULL UNIQUE,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_rt_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED,
  action      VARCHAR(100) NOT NULL,
  module      VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50),
  entity_id   INT UNSIGNED,
  old_data    JSON,
  new_data    JSON,
  ip_address  VARCHAR(45),
  user_agent  VARCHAR(500),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_al_user (user_id),
  INDEX idx_al_module (module),
  INDEX idx_al_created (created_at),
  CONSTRAINT fk_al_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- STAFF MANAGEMENT
-- ============================================================

CREATE TABLE departments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE staff (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED UNIQUE,
  department_id   INT UNSIGNED NOT NULL,
  employee_code   VARCHAR(20) NOT NULL UNIQUE,
  name            VARCHAR(100) NOT NULL,
  phone           VARCHAR(20) NOT NULL,
  email           VARCHAR(150),
  address         TEXT,
  aadhaar_number  VARCHAR(20),
  date_of_birth   DATE,
  date_of_joining DATE NOT NULL,
  salary          DECIMAL(10,2),
  shift           ENUM('morning','afternoon','evening','night') DEFAULT 'morning',
  is_active       TINYINT(1) DEFAULT 1,
  photo_url       VARCHAR(500),
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_staff_dept (department_id),
  INDEX idx_staff_user (user_id),
  CONSTRAINT fk_staff_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_staff_dept FOREIGN KEY (department_id) REFERENCES departments(id)
) ENGINE=InnoDB;

CREATE TABLE attendance (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  staff_id      INT UNSIGNED NOT NULL,
  date          DATE NOT NULL,
  check_in      TIME,
  check_out     TIME,
  status        ENUM('present','absent','half_day','on_leave') NOT NULL DEFAULT 'present',
  notes         VARCHAR(255),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attendance (staff_id, date),
  INDEX idx_att_date (date),
  CONSTRAINT fk_att_staff FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE leaves (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  staff_id      INT UNSIGNED NOT NULL,
  leave_type    ENUM('sick','casual','earned','unpaid') NOT NULL,
  from_date     DATE NOT NULL,
  to_date       DATE NOT NULL,
  reason        TEXT,
  status        ENUM('pending','approved','rejected') DEFAULT 'pending',
  approved_by   INT UNSIGNED,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_staff FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
  CONSTRAINT fk_leave_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_leave_staff (staff_id),
  INDEX idx_leave_dates (from_date, to_date)
) ENGINE=InnoDB;

-- ============================================================
-- GUESTS
-- ============================================================

CREATE TABLE guests (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(100) NOT NULL,
  phone             VARCHAR(20) NOT NULL,
  email             VARCHAR(150),
  address           TEXT,
  city              VARCHAR(100),
  country           VARCHAR(100) DEFAULT 'India',
  nationality       VARCHAR(100),
  id_type           ENUM('aadhaar','passport','driving_license','pan','voter_id','other'),
  id_number         VARCHAR(50),
  id_doc_url        VARCHAR(500),
  photo_url         VARCHAR(500),
  date_of_birth     DATE,
  gender            ENUM('male','female','other'),
  company_name      VARCHAR(150),
  gstin             VARCHAR(20),
  loyalty_points    INT UNSIGNED DEFAULT 0,
  tier              ENUM('regular','vip','platinum') DEFAULT 'regular',
  notes             TEXT,
  is_blacklisted    TINYINT(1) DEFAULT 0,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_guest_phone (phone),
  INDEX idx_guest_email (email),
  INDEX idx_guest_tier (tier),
  FULLTEXT idx_guest_name (name)
) ENGINE=InnoDB;

-- ============================================================
-- ROOM MANAGEMENT
-- ============================================================

CREATE TABLE room_types (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(100) NOT NULL UNIQUE,
  description     TEXT,
  base_rate       DECIMAL(10,2) NOT NULL,
  max_adults      TINYINT UNSIGNED DEFAULT 2,
  max_children    TINYINT UNSIGNED DEFAULT 2,
  amenities       JSON,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE rooms (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_number     VARCHAR(10) NOT NULL UNIQUE,
  room_type_id    INT UNSIGNED NOT NULL,
  floor           TINYINT UNSIGNED NOT NULL,
  status          ENUM('available','occupied','reserved','cleaning','maintenance','out_of_service') DEFAULT 'available',
  current_rate    DECIMAL(10,2),
  description     TEXT,
  is_active       TINYINT(1) DEFAULT 1,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rooms_type (room_type_id),
  INDEX idx_rooms_status (status),
  INDEX idx_rooms_floor (floor),
  CONSTRAINT fk_rooms_type FOREIGN KEY (room_type_id) REFERENCES room_types(id)
) ENGINE=InnoDB;

CREATE TABLE room_images (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id     INT UNSIGNED NOT NULL,
  url         VARCHAR(500) NOT NULL,
  caption     VARCHAR(255),
  is_primary  TINYINT(1) DEFAULT 0,
  sort_order  TINYINT UNSIGNED DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ri_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  INDEX idx_ri_room (room_id)
) ENGINE=InnoDB;

CREATE TABLE dynamic_pricing (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_type_id    INT UNSIGNED NOT NULL,
  from_date       DATE NOT NULL,
  to_date         DATE NOT NULL,
  rate            DECIMAL(10,2) NOT NULL,
  reason          VARCHAR(255),
  created_by      INT UNSIGNED,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dp_type FOREIGN KEY (room_type_id) REFERENCES room_types(id),
  CONSTRAINT fk_dp_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_dp_dates (from_date, to_date),
  INDEX idx_dp_type (room_type_id)
) ENGINE=InnoDB;

-- ============================================================
-- RESERVATIONS & BOOKINGS
-- ============================================================

CREATE TABLE bookings (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_ref         VARCHAR(20) NOT NULL UNIQUE,
  guest_id            INT UNSIGNED NOT NULL,
  room_id             INT UNSIGNED NOT NULL,
  booking_type        ENUM('walkin','advance','group','online') DEFAULT 'walkin',
  status              ENUM('pending','confirmed','checked_in','checked_out','cancelled','no_show') DEFAULT 'pending',
  checkin_date        DATE NOT NULL,
  checkout_date       DATE NOT NULL,
  actual_checkin      DATETIME,
  actual_checkout     DATETIME,
  adults              TINYINT UNSIGNED DEFAULT 1,
  children            TINYINT UNSIGNED DEFAULT 0,
  nights              SMALLINT UNSIGNED GENERATED ALWAYS AS (DATEDIFF(checkout_date, checkin_date)) STORED,
  room_rate           DECIMAL(10,2) NOT NULL,
  total_room_amount   DECIMAL(10,2) GENERATED ALWAYS AS (nights * room_rate) STORED,
  advance_paid        DECIMAL(10,2) DEFAULT 0,
  special_requests    TEXT,
  source              VARCHAR(100),
  group_id            INT UNSIGNED,
  created_by          INT UNSIGNED,
  created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_bk_guest (guest_id),
  INDEX idx_bk_room (room_id),
  INDEX idx_bk_dates (checkin_date, checkout_date),
  INDEX idx_bk_status (status),
  INDEX idx_bk_ref (booking_ref),
  CONSTRAINT fk_bk_guest FOREIGN KEY (guest_id) REFERENCES guests(id),
  CONSTRAINT fk_bk_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT fk_bk_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE booking_groups (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_ref     VARCHAR(20) NOT NULL UNIQUE,
  group_name    VARCHAR(150),
  contact_name  VARCHAR(100),
  contact_phone VARCHAR(20),
  notes         TEXT,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

ALTER TABLE bookings ADD CONSTRAINT fk_bk_group FOREIGN KEY (group_id) REFERENCES booking_groups(id) ON DELETE SET NULL;

-- ============================================================
-- RESTAURANT — TABLES, MENU, KOT
-- ============================================================

CREATE TABLE restaurant_tables (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  table_number VARCHAR(10) NOT NULL UNIQUE,
  capacity    TINYINT UNSIGNED NOT NULL DEFAULT 4,
  section     VARCHAR(50),
  status      ENUM('available','occupied','reserved','cleaning') DEFAULT 'available',
  is_active   TINYINT(1) DEFAULT 1,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE food_categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255),
  sort_order  TINYINT UNSIGNED DEFAULT 0,
  is_active   TINYINT(1) DEFAULT 1,
  image_url   VARCHAR(500),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE menu_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id     INT UNSIGNED NOT NULL,
  name            VARCHAR(150) NOT NULL,
  description     TEXT,
  price           DECIMAL(8,2) NOT NULL,
  discount_price  DECIMAL(8,2),
  tax_rate        DECIMAL(5,2) DEFAULT 5.00,
  prep_time_mins  TINYINT UNSIGNED DEFAULT 15,
  is_veg          TINYINT(1) DEFAULT 1,
  is_available    TINYINT(1) DEFAULT 1,
  image_url       VARCHAR(500),
  tags            JSON,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mi_category (category_id),
  INDEX idx_mi_available (is_available),
  CONSTRAINT fk_mi_cat FOREIGN KEY (category_id) REFERENCES food_categories(id)
) ENGINE=InnoDB;

CREATE TABLE menu_variants (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id     INT UNSIGNED NOT NULL,
  name        VARCHAR(100) NOT NULL,
  price       DECIMAL(8,2) NOT NULL,
  is_available TINYINT(1) DEFAULT 1,
  CONSTRAINT fk_mv_item FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
  INDEX idx_mv_item (item_id)
) ENGINE=InnoDB;

CREATE TABLE kot_orders (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kot_number      VARCHAR(20) NOT NULL UNIQUE,
  order_type      ENUM('dine_in','room_service','takeaway') DEFAULT 'dine_in',
  table_id        INT UNSIGNED,
  booking_id      INT UNSIGNED,
  waiter_id       INT UNSIGNED,
  chef_id         INT UNSIGNED,
  status          ENUM('new','accepted','preparing','ready','served','cancelled') DEFAULT 'new',
  priority        ENUM('normal','high','urgent') DEFAULT 'normal',
  notes           TEXT,
  cancelled_reason VARCHAR(255),
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  accepted_at     TIMESTAMP NULL,
  ready_at        TIMESTAMP NULL,
  served_at       TIMESTAMP NULL,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_kot_status (status),
  INDEX idx_kot_table (table_id),
  INDEX idx_kot_booking (booking_id),
  INDEX idx_kot_created (created_at),
  CONSTRAINT fk_kot_table FOREIGN KEY (table_id) REFERENCES restaurant_tables(id) ON DELETE SET NULL,
  CONSTRAINT fk_kot_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_kot_waiter FOREIGN KEY (waiter_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_kot_chef FOREIGN KEY (chef_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE kot_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kot_id          INT UNSIGNED NOT NULL,
  menu_item_id    INT UNSIGNED NOT NULL,
  variant_id      INT UNSIGNED,
  quantity        TINYINT UNSIGNED NOT NULL DEFAULT 1,
  unit_price      DECIMAL(8,2) NOT NULL,
  discount        DECIMAL(8,2) DEFAULT 0,
  notes           VARCHAR(255),
  status          ENUM('pending','preparing','done','cancelled') DEFAULT 'pending',
  CONSTRAINT fk_koti_kot FOREIGN KEY (kot_id) REFERENCES kot_orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_koti_item FOREIGN KEY (menu_item_id) REFERENCES menu_items(id),
  CONSTRAINT fk_koti_variant FOREIGN KEY (variant_id) REFERENCES menu_variants(id) ON DELETE SET NULL,
  INDEX idx_koti_kot (kot_id)
) ENGINE=InnoDB;

-- ============================================================
-- BILLING & INVOICES
-- ============================================================

CREATE TABLE invoices (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_number    VARCHAR(30) NOT NULL UNIQUE,
  invoice_type      ENUM('room','restaurant','room_service','laundry','combined') NOT NULL,
  booking_id        INT UNSIGNED,
  guest_id          INT UNSIGNED NOT NULL,
  subtotal          DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount_amount   DECIMAL(10,2) DEFAULT 0,
  cgst_rate         DECIMAL(5,2) DEFAULT 6.00,
  sgst_rate         DECIMAL(5,2) DEFAULT 6.00,
  cgst_amount       DECIMAL(10,2) DEFAULT 0,
  sgst_amount       DECIMAL(10,2) DEFAULT 0,
  total_amount      DECIMAL(12,2) NOT NULL DEFAULT 0,
  paid_amount       DECIMAL(12,2) DEFAULT 0,
  balance_due       DECIMAL(12,2) GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  status            ENUM('draft','issued','paid','partial','cancelled') DEFAULT 'draft',
  notes             TEXT,
  created_by        INT UNSIGNED,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inv_booking (booking_id),
  INDEX idx_inv_guest (guest_id),
  INDEX idx_inv_status (status),
  INDEX idx_inv_number (invoice_number),
  CONSTRAINT fk_inv_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_inv_guest FOREIGN KEY (guest_id) REFERENCES guests(id),
  CONSTRAINT fk_inv_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE invoice_items (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id    INT UNSIGNED NOT NULL,
  description   VARCHAR(255) NOT NULL,
  item_type     ENUM('room','food','room_service','laundry','tax','discount','other') NOT NULL,
  quantity      DECIMAL(8,2) DEFAULT 1,
  unit_price    DECIMAL(10,2) NOT NULL,
  total         DECIMAL(12,2) NOT NULL,
  ref_id        INT UNSIGNED,
  CONSTRAINT fk_ii_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
  INDEX idx_ii_invoice (invoice_id)
) ENGINE=InnoDB;

CREATE TABLE payments (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id      INT UNSIGNED NOT NULL,
  amount          DECIMAL(12,2) NOT NULL,
  payment_mode    ENUM('cash','upi','card','net_banking','cheque','credit','other') NOT NULL,
  transaction_ref VARCHAR(100),
  payment_date    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  received_by     INT UNSIGNED,
  notes           VARCHAR(255),
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  CONSTRAINT fk_pay_user FOREIGN KEY (received_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_pay_invoice (invoice_id),
  INDEX idx_pay_date (payment_date),
  INDEX idx_pay_mode (payment_mode)
) ENGINE=InnoDB;

-- ============================================================
-- INVENTORY
-- ============================================================

CREATE TABLE inventory_categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        ENUM('kitchen','housekeeping','consumables','maintenance','other') NOT NULL UNIQUE,
  description VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE suppliers (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  contact     VARCHAR(100),
  phone       VARCHAR(20),
  email       VARCHAR(150),
  address     TEXT,
  gstin       VARCHAR(20),
  is_active   TINYINT(1) DEFAULT 1,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE inventory_items (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id     INT UNSIGNED NOT NULL,
  name            VARCHAR(150) NOT NULL,
  sku             VARCHAR(50) UNIQUE,
  unit            VARCHAR(20) NOT NULL DEFAULT 'pcs',
  current_qty     DECIMAL(10,2) DEFAULT 0,
  min_qty         DECIMAL(10,2) NOT NULL DEFAULT 0,
  max_qty         DECIMAL(10,2),
  unit_cost       DECIMAL(10,2) DEFAULT 0,
  expiry_date     DATE,
  storage_location VARCHAR(100),
  is_active       TINYINT(1) DEFAULT 1,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inv_category (category_id),
  INDEX idx_inv_qty (current_qty),
  CONSTRAINT fk_inv_cat FOREIGN KEY (category_id) REFERENCES inventory_categories(id)
) ENGINE=InnoDB;

CREATE TABLE stock_transactions (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  item_id         INT UNSIGNED NOT NULL,
  transaction_type ENUM('purchase','consumption','wastage','adjustment','return') NOT NULL,
  quantity        DECIMAL(10,2) NOT NULL,
  unit_cost       DECIMAL(10,2),
  total_cost      DECIMAL(12,2),
  supplier_id     INT UNSIGNED,
  reference_id    INT UNSIGNED,
  reference_type  VARCHAR(50),
  notes           VARCHAR(255),
  performed_by    INT UNSIGNED,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_st_item FOREIGN KEY (item_id) REFERENCES inventory_items(id),
  CONSTRAINT fk_st_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
  CONSTRAINT fk_st_user FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_st_item (item_id),
  INDEX idx_st_type (transaction_type),
  INDEX idx_st_date (created_at)
) ENGINE=InnoDB;

CREATE TABLE menu_item_ingredients (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  menu_item_id    INT UNSIGNED NOT NULL,
  inventory_item_id INT UNSIGNED NOT NULL,
  quantity_used   DECIMAL(8,4) NOT NULL,
  unit            VARCHAR(20),
  UNIQUE KEY uq_mii (menu_item_id, inventory_item_id),
  CONSTRAINT fk_mii_menu FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
  CONSTRAINT fk_mii_inv FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id)
) ENGINE=InnoDB;

-- ============================================================
-- HOUSEKEEPING
-- ============================================================

CREATE TABLE housekeeping_tasks (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id         INT UNSIGNED NOT NULL,
  assigned_to     INT UNSIGNED,
  task_type       ENUM('checkout_clean','daily_clean','deep_clean','turndown','inspection') DEFAULT 'daily_clean',
  status          ENUM('pending','in_progress','completed','skipped') DEFAULT 'pending',
  priority        ENUM('low','normal','high','urgent') DEFAULT 'normal',
  checklist       JSON,
  notes           TEXT,
  scheduled_for   DATE NOT NULL,
  started_at      TIMESTAMP NULL,
  completed_at    TIMESTAMP NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_hk_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT fk_hk_staff FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_hk_room (room_id),
  INDEX idx_hk_date (scheduled_for),
  INDEX idx_hk_status (status)
) ENGINE=InnoDB;

-- ============================================================
-- LAUNDRY
-- ============================================================

CREATE TABLE laundry_orders (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_number    VARCHAR(20) NOT NULL UNIQUE,
  booking_id      INT UNSIGNED,
  guest_id        INT UNSIGNED,
  items_detail    TEXT NOT NULL,
  item_count      TINYINT UNSIGNED DEFAULT 1,
  amount          DECIMAL(8,2) DEFAULT 0,
  status          ENUM('pending','collected','in_wash','ready','delivered') DEFAULT 'pending',
  pickup_time     DATETIME,
  delivery_time   DATETIME,
  actual_delivery DATETIME,
  notes           VARCHAR(255),
  created_by      INT UNSIGNED,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_laun_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_laun_guest FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE SET NULL,
  CONSTRAINT fk_laun_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_laun_booking (booking_id),
  INDEX idx_laun_status (status),
  INDEX idx_laun_date (created_at)
) ENGINE=InnoDB;

-- ============================================================
-- ACCOUNTING
-- ============================================================

CREATE TABLE expense_categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE expenses (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id     INT UNSIGNED NOT NULL,
  description     TEXT NOT NULL,
  amount          DECIMAL(12,2) NOT NULL,
  expense_date    DATE NOT NULL,
  payment_mode    ENUM('cash','upi','card','net_banking','cheque','other') NOT NULL,
  receipt_url     VARCHAR(500),
  approved_by     INT UNSIGNED,
  notes           TEXT,
  created_by      INT UNSIGNED,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_exp_date (expense_date),
  INDEX idx_exp_category (category_id),
  CONSTRAINT fk_exp_cat FOREIGN KEY (category_id) REFERENCES expense_categories(id),
  CONSTRAINT fk_exp_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_exp_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE night_audit_log (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  audit_date      DATE NOT NULL UNIQUE,
  room_revenue    DECIMAL(14,2) DEFAULT 0,
  fnb_revenue     DECIMAL(14,2) DEFAULT 0,
  laundry_revenue DECIMAL(14,2) DEFAULT 0,
  other_revenue   DECIMAL(14,2) DEFAULT 0,
  total_revenue   DECIMAL(14,2) DEFAULT 0,
  total_expenses  DECIMAL(14,2) DEFAULT 0,
  checkins_count  SMALLINT UNSIGNED DEFAULT 0,
  checkouts_count SMALLINT UNSIGNED DEFAULT 0,
  occupancy_pct   DECIMAL(5,2) DEFAULT 0,
  performed_by    INT UNSIGNED,
  notes           TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_nal_user FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- WHATSAPP / NOTIFICATIONS
-- ============================================================

CREATE TABLE whatsapp_logs (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  guest_id        INT UNSIGNED,
  phone           VARCHAR(20) NOT NULL,
  message_type    ENUM('booking_confirm','checkin_confirm','checkout','invoice','payment_receipt','reminder','custom') NOT NULL,
  template_name   VARCHAR(100),
  message_body    TEXT,
  status          ENUM('queued','sent','delivered','failed','read') DEFAULT 'queued',
  provider_msg_id VARCHAR(100),
  error_message   TEXT,
  sent_at         TIMESTAMP NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_wa_guest (guest_id),
  INDEX idx_wa_status (status),
  INDEX idx_wa_type (message_type),
  CONSTRAINT fk_wa_guest FOREIGN KEY (guest_id) REFERENCES guests(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- AI / ANALYTICS CACHE
-- ============================================================

CREATE TABLE ai_predictions (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  prediction_date DATE NOT NULL,
  type            ENUM('revenue','occupancy','fnb','room_rate') NOT NULL,
  predicted_value DECIMAL(14,2) NOT NULL,
  actual_value    DECIMAL(14,2),
  confidence_pct  DECIMAL(5,2),
  model_version   VARCHAR(20),
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ai_date (prediction_date),
  INDEX idx_ai_type (type)
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================
-- SEED DATA
-- =====================

-- ============================================================
-- LuxStay Hotel ERP — Seed Data
-- ============================================================
USE luxstay;

-- Roles
INSERT INTO roles (name, display_name) VALUES
('owner',        'Owner'),
('manager',      'Manager'),
('receptionist', 'Receptionist'),
('cashier',      'Cashier'),
('waiter',       'Waiter'),
('chef',         'Chef'),
('housekeeping', 'Housekeeping Staff'),
('accountant',   'Accountant');

-- Permissions
INSERT INTO permissions (module, action, description) VALUES
('dashboard',    'view',   'View dashboard'),
('rooms',        'view',   'View rooms'),
('rooms',        'create', 'Add rooms'),
('rooms',        'edit',   'Edit rooms'),
('rooms',        'delete', 'Delete rooms'),
('bookings',     'view',   'View bookings'),
('bookings',     'create', 'Create bookings'),
('bookings',     'edit',   'Edit bookings'),
('bookings',     'delete', 'Cancel bookings'),
('guests',       'view',   'View guests'),
('guests',       'create', 'Add guests'),
('guests',       'edit',   'Edit guests'),
('restaurant',   'view',   'View restaurant'),
('restaurant',   'create', 'Create orders'),
('restaurant',   'edit',   'Edit orders'),
('kitchen',      'view',   'View KOT'),
('kitchen',      'edit',   'Update KOT status'),
('inventory',    'view',   'View inventory'),
('inventory',    'create', 'Add stock'),
('inventory',    'edit',   'Edit inventory'),
('staff',        'view',   'View staff'),
('staff',        'create', 'Add staff'),
('staff',        'edit',   'Edit staff'),
('billing',      'view',   'View billing'),
('billing',      'create', 'Create invoices'),
('billing',      'approve','Approve payments'),
('accounting',   'view',   'View accounting'),
('accounting',   'create', 'Add expenses'),
('reports',      'view',   'View reports'),
('reports',      'export', 'Export reports'),
('settings',     'view',   'View settings'),
('settings',     'edit',   'Edit settings');

-- Owner gets all permissions
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.name = 'owner';

-- Manager gets most permissions (all except settings delete)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'manager'
  AND p.module != 'settings' OR (p.module = 'settings' AND p.action = 'view');

-- Receptionist
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'receptionist'
  AND p.module IN ('dashboard','rooms','bookings','guests','billing','laundry')
  AND p.action IN ('view','create','edit');

-- Cashier
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'cashier'
  AND p.module IN ('dashboard','billing','accounting','reports')
  AND p.action IN ('view','create','approve');

-- Waiter
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'waiter'
  AND p.module IN ('restaurant','kitchen')
  AND p.action IN ('view','create','edit');

-- Chef
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'chef'
  AND p.module IN ('kitchen','inventory')
  AND p.action IN ('view','edit');

-- Housekeeping
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'housekeeping' AND p.module = 'rooms' AND p.action IN ('view','edit');

-- Accountant
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'accountant'
  AND p.module IN ('billing','accounting','reports','expenses')
  AND p.action IN ('view','create','edit','export');

-- Departments
INSERT INTO departments (name) VALUES
('Management'),('Front Desk'),('Restaurant'),('Kitchen'),
('Housekeeping'),('Finance'),('Maintenance'),('Security');

-- Users (passwords are bcrypt of 'Password@123')
INSERT INTO users (role_id, name, email, phone, password_hash) VALUES
((SELECT id FROM roles WHERE name='manager'),      'Raj Sharma',    'raj@luxstay.in',    '9800000001', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='receptionist'), 'Priya Nair',    'priya@luxstay.in',  '9800000002', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='waiter'),       'Mohan Das',     'mohan@luxstay.in',  '9800000003', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='chef'),         'Lakshmi Kumar', 'lakshmi@luxstay.in','9800000004', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='waiter'),       'Ravi Shankar',  'ravi@luxstay.in',   '9800000005', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='housekeeping'), 'Anita Reddy',   'anita@luxstay.in',  '9800000006', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='cashier'),      'Sunil Mehta',   'sunil@luxstay.in',  '9800000007', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG'),
((SELECT id FROM roles WHERE name='accountant'),   'Kavya Patel',   'kavya@luxstay.in',  '9800000008', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG');

-- Staff records
INSERT INTO staff (user_id, department_id, employee_code, name, phone, shift, date_of_joining, salary) VALUES
(1, 1, 'EMP001', 'Raj Sharma',    '9800000001', 'morning',   '2020-01-15', 75000),
(2, 2, 'EMP002', 'Priya Nair',    '9800000002', 'morning',   '2021-03-20', 35000),
(3, 3, 'EMP003', 'Mohan Das',     '9800000003', 'morning',   '2022-06-01', 22000),
(4, 4, 'EMP004', 'Lakshmi Kumar', '9800000004', 'morning',   '2021-09-15', 40000),
(5, 3, 'EMP005', 'Ravi Shankar',  '9800000005', 'afternoon', '2022-11-01', 22000),
(6, 5, 'EMP006', 'Anita Reddy',   '9800000006', 'morning',   '2023-02-10', 18000),
(7, 6, 'EMP007', 'Sunil Mehta',   '9800000007', 'morning',   '2021-07-01', 32000),
(8, 6, 'EMP008', 'Kavya Patel',   '9800000008', 'morning',   '2020-12-01', 45000);

-- Room Types
INSERT INTO room_types (name, description, base_rate, max_adults, max_children, amenities) VALUES
('Standard',        'Comfortable standard room',    2500,  2, 1, '["AC","TV","WiFi","Geyser","Wardrobe"]'),
('Deluxe',          'Spacious deluxe room',         4500,  2, 2, '["AC","LED TV","WiFi","Mini Fridge","Geyser","Safe","Wardrobe"]'),
('Premium Deluxe',  'Premium room with city view',  6500,  2, 2, '["AC","55 inch TV","WiFi","Mini Bar","Geyser","Safe","Bathtub","Balcony"]'),
('Executive',       'Executive business room',      8500,  2, 1, '["AC","55 inch TV","WiFi","Mini Bar","Geyser","Safe","Work Desk","City View"]'),
('Family Suite',    'Spacious family suite',        12000, 4, 3, '["AC","2x TV","WiFi","Mini Bar","Kitchenette","2 Bathrooms","Living Area"]'),
('Luxury Suite',    'Premium luxury suite',         18000, 4, 2, '["AC","65 inch TV","WiFi","Full Bar","Jacuzzi","2 Bathrooms","Living Room","Dining","Terrace"]');

-- Rooms
INSERT INTO rooms (room_number, room_type_id, floor, status) VALUES
('101', 1, 1, 'occupied'), ('102', 1, 1, 'available'), ('103', 2, 1, 'reserved'),
('104', 2, 1, 'cleaning'), ('105', 1, 1, 'available'),
('201', 3, 2, 'occupied'), ('202', 3, 2, 'occupied'),  ('203', 4, 2, 'available'),
('204', 4, 2, 'maintenance'), ('205', 1, 2, 'available'),
('301', 5, 3, 'occupied'), ('302', 5, 3, 'reserved'),  ('303', 6, 3, 'available'),
('304', 6, 3, 'occupied'), ('305', 3, 3, 'available');

-- Guests
INSERT INTO guests (name, phone, email, nationality, id_type, id_number, tier, loyalty_points) VALUES
('Amit Kumar',    '9876543210', 'amit@email.com',   'Indian', 'aadhaar',  '1234-5678-9012', 'vip',      450),
('Priya Singh',   '9876543211', 'priya@email.com',  'Indian', 'passport', 'P1234567',       'regular',  280),
('Rahul Verma',   '9876543212', 'rahul@email.com',  'Indian', 'aadhaar',  '2345-6789-0123', 'vip',      920),
('Neha Gupta',    '9876543213', 'neha@email.com',   'Indian', 'aadhaar',  '3456-7890-1234', 'regular',  180),
('Vikram Sharma', '9876543214', 'vikram@email.com', 'Indian', 'passport', 'P2345678',       'platinum', 1650),
('Anita Patel',   '9876543215', 'anita@email.com',  'Indian', 'aadhaar',  '4567-8901-2345', 'regular',  90),
('Suresh Reddy',  '9876543216', 'suresh@email.com', 'Indian', 'passport', 'P3456789',       'vip',      780),
('Kavitha Iyer',  '9876543217', 'kavitha@email.com','Indian', 'aadhaar',  '5678-9012-3456', 'regular',  50);

-- Food Categories
INSERT INTO food_categories (name, sort_order) VALUES
('Starters', 1), ('Main Course', 2), ('Desserts', 3),
('Beverages', 4), ('Breakfast', 5), ('Snacks', 6);

-- Menu Items
INSERT INTO menu_items (category_id, name, price, prep_time_mins, is_veg, tax_rate) VALUES
(1, 'Paneer Tikka',       280, 20, 1, 5),
(1, 'Veg Spring Roll',    220, 15, 1, 5),
(1, 'Chicken Tikka',      340, 25, 0, 5),
(1, 'Crispy Corn',        180, 12, 1, 5),
(2, 'Butter Chicken',     380, 25, 0, 5),
(2, 'Dal Makhani',        280, 20, 1, 5),
(2, 'Veg Biryani',        320, 30, 1, 5),
(2, 'Chicken Biryani',    380, 30, 0, 5),
(2, 'Paneer Butter Masala',320, 20, 1, 5),
(2, 'Kadai Chicken',      360, 22, 0, 5),
(3, 'Gulab Jamun',        120, 5,  1, 5),
(3, 'Ice Cream Sundae',   180, 5,  1, 5),
(3, 'Ras Malai',          150, 5,  1, 5),
(4, 'Masala Chai',         60, 5,  1, 5),
(4, 'Fresh Lime Soda',     80, 3,  1, 5),
(4, 'Fresh Juice',        120, 5,  1, 5),
(4, 'Cold Coffee',        150, 8,  1, 5),
(5, 'English Breakfast',  320, 20, 0, 5),
(5, 'Idli Sambhar',       150, 15, 1, 5),
(5, 'Poha',               100, 10, 1, 5),
(5, 'Paratha with Curd',  180, 12, 1, 5),
(6, 'Club Sandwich',      240, 12, 0, 5),
(6, 'Veg Sandwich',       180, 10, 1, 5),
(6, 'French Fries',       160, 8,  1, 5);

-- Restaurant Tables
INSERT INTO restaurant_tables (table_number, capacity, section, status) VALUES
('T1',2,'Main Hall','occupied'), ('T2',4,'Main Hall','available'),
('T3',4,'Main Hall','occupied'), ('T4',6,'Main Hall','reserved'),
('T5',4,'Main Hall','occupied'), ('T6',2,'Window','available'),
('T7',8,'Banquet','occupied'),   ('T8',6,'Banquet','available'),
('T9',4,'Window','available'),   ('T10',4,'Window','reserved'),
('T11',2,'Terrace','occupied'),  ('T12',6,'Terrace','available');

-- Expense Categories
INSERT INTO expense_categories (name) VALUES
('Staff Salaries'),('F&B Purchase'),('Utilities'),('Maintenance'),
('Marketing'),('Housekeeping Supplies'),('Laundry Chemicals'),('Miscellaneous');

-- Inventory Categories
INSERT INTO inventory_categories (name) VALUES
('kitchen'),('housekeeping'),('consumables'),('maintenance');

-- Inventory Items
INSERT INTO inventory_items (category_id, name, sku, unit, current_qty, min_qty, max_qty, unit_cost) VALUES
(1,'Rice (Basmati)',   'KIT001','kg',   45, 20, 100, 85),
(1,'Chicken',         'KIT002','kg',    8, 15,  50, 240),
(1,'Onions',          'KIT003','kg',   12, 10,  40,  35),
(1,'Tomatoes',        'KIT004','kg',    6,  8,  30,  45),
(1,'Cooking Oil',     'KIT005','liters',15,10,  40, 130),
(1,'Milk',            'KIT006','liters',18,20,  60,  60),
(1,'Paneer',          'KIT007','kg',    5, 8,   25, 320),
(1,'Basmati (Biryani)','KIT008','kg',  30,15,   80,  90),
(2,'Toilet Paper',    'HK001', 'rolls',120,50, 300,  15),
(2,'Shampoo',         'HK002', 'bottles',45,30,150,  80),
(2,'Towels',          'HK003', 'pcs',  38,40,  120,  450),
(2,'Bed Sheets',      'HK004', 'sets', 22,20,   80, 1200),
(2,'Pillow Covers',   'HK005', 'pcs',  55,40,  150,  180),
(3,'Soap Bars',       'CN001', 'pcs',  200,100,400,   25),
(3,'Toothbrush',      'CN002', 'pcs',  80, 50, 200,   30),
(3,'Mineral Water',   'CN003', 'bottles',150,80,300,  20);