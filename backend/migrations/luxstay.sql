-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Jul 08, 2026 at 11:50 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `luxstay`
--

-- --------------------------------------------------------

--
-- Table structure for table `ai_predictions`
--

CREATE TABLE `ai_predictions` (
  `id` int(10) UNSIGNED NOT NULL,
  `prediction_date` date NOT NULL,
  `type` enum('revenue','occupancy','fnb','room_rate') NOT NULL,
  `predicted_value` decimal(14,2) NOT NULL,
  `actual_value` decimal(14,2) DEFAULT NULL,
  `confidence_pct` decimal(5,2) DEFAULT NULL,
  `model_version` varchar(20) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `attendance`
--

CREATE TABLE `attendance` (
  `id` int(10) UNSIGNED NOT NULL,
  `staff_id` int(10) UNSIGNED NOT NULL,
  `date` date NOT NULL,
  `check_in` time DEFAULT NULL,
  `check_out` time DEFAULT NULL,
  `status` enum('present','absent','half_day','on_leave') NOT NULL DEFAULT 'present',
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `audit_logs`
--

CREATE TABLE `audit_logs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `user_id` int(10) UNSIGNED DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `module` varchar(50) NOT NULL,
  `entity_type` varchar(50) DEFAULT NULL,
  `entity_id` int(10) UNSIGNED DEFAULT NULL,
  `old_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`old_data`)),
  `new_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`new_data`)),
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `audit_logs`
--

INSERT INTO `audit_logs` (`id`, `user_id`, `action`, `module`, `entity_type`, `entity_id`, `old_data`, `new_data`, `ip_address`, `user_agent`, `created_at`) VALUES
(1, 1, 'PATCH /rooms/2/status', 'rooms', 'rooms', NULL, NULL, '{\"status\":\"occupied\"}', '::1', NULL, '2026-06-30 08:29:51');

-- --------------------------------------------------------

--
-- Table structure for table `bookings`
--

CREATE TABLE `bookings` (
  `id` int(10) UNSIGNED NOT NULL,
  `booking_ref` varchar(20) NOT NULL,
  `guest_id` int(10) UNSIGNED NOT NULL,
  `room_id` int(10) UNSIGNED NOT NULL,
  `booking_type` enum('walkin','advance','group','online') DEFAULT 'walkin',
  `status` enum('pending','confirmed','checked_in','checked_out','cancelled','no_show') DEFAULT 'pending',
  `checkin_date` date NOT NULL,
  `checkout_date` date NOT NULL,
  `actual_checkin` datetime DEFAULT NULL,
  `actual_checkout` datetime DEFAULT NULL,
  `adults` tinyint(3) UNSIGNED DEFAULT 1,
  `children` tinyint(3) UNSIGNED DEFAULT 0,
  `nights` smallint(5) UNSIGNED GENERATED ALWAYS AS (to_days(`checkout_date`) - to_days(`checkin_date`)) STORED,
  `room_rate` decimal(10,2) NOT NULL,
  `total_room_amount` decimal(10,2) GENERATED ALWAYS AS (`nights` * `room_rate`) STORED,
  `advance_paid` decimal(10,2) DEFAULT 0.00,
  `special_requests` text DEFAULT NULL,
  `source` varchar(100) DEFAULT NULL,
  `group_id` int(10) UNSIGNED DEFAULT NULL,
  `created_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `booking_groups`
--

CREATE TABLE `booking_groups` (
  `id` int(10) UNSIGNED NOT NULL,
  `group_ref` varchar(20) NOT NULL,
  `group_name` varchar(150) DEFAULT NULL,
  `contact_name` varchar(100) DEFAULT NULL,
  `contact_phone` varchar(20) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `departments`
--

CREATE TABLE `departments` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `departments`
--

INSERT INTO `departments` (`id`, `name`, `description`, `created_at`) VALUES
(1, 'Management', NULL, '2026-06-30 07:35:13'),
(2, 'Front Desk', NULL, '2026-06-30 07:35:13'),
(3, 'Restaurant', NULL, '2026-06-30 07:35:13'),
(4, 'Kitchen', NULL, '2026-06-30 07:35:13'),
(5, 'Housekeeping', NULL, '2026-06-30 07:35:13'),
(6, 'Finance', NULL, '2026-06-30 07:35:13'),
(7, 'Maintenance', NULL, '2026-06-30 07:35:13'),
(8, 'Security', NULL, '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `dynamic_pricing`
--

CREATE TABLE `dynamic_pricing` (
  `id` int(10) UNSIGNED NOT NULL,
  `room_type_id` int(10) UNSIGNED NOT NULL,
  `from_date` date NOT NULL,
  `to_date` date NOT NULL,
  `rate` decimal(10,2) NOT NULL,
  `reason` varchar(255) DEFAULT NULL,
  `created_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `expenses`
--

CREATE TABLE `expenses` (
  `id` int(10) UNSIGNED NOT NULL,
  `category_id` int(10) UNSIGNED NOT NULL,
  `description` text NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `expense_date` date NOT NULL,
  `payment_mode` enum('cash','upi','card','net_banking','cheque','other') NOT NULL,
  `receipt_url` varchar(500) DEFAULT NULL,
  `approved_by` int(10) UNSIGNED DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `expense_categories`
--

CREATE TABLE `expense_categories` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `expense_categories`
--

INSERT INTO `expense_categories` (`id`, `name`, `description`, `created_at`) VALUES
(1, 'Staff Salaries', NULL, '2026-06-30 07:35:13'),
(2, 'F&B Purchase', NULL, '2026-06-30 07:35:13'),
(3, 'Utilities', NULL, '2026-06-30 07:35:13'),
(4, 'Maintenance', NULL, '2026-06-30 07:35:13'),
(5, 'Marketing', NULL, '2026-06-30 07:35:13'),
(6, 'Housekeeping Supplies', NULL, '2026-06-30 07:35:13'),
(7, 'Laundry Chemicals', NULL, '2026-06-30 07:35:13'),
(8, 'Miscellaneous', NULL, '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `food_categories`
--

CREATE TABLE `food_categories` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `sort_order` tinyint(3) UNSIGNED DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `image_url` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `food_categories`
--

INSERT INTO `food_categories` (`id`, `name`, `description`, `sort_order`, `is_active`, `image_url`, `created_at`) VALUES
(1, 'Starters', NULL, 1, 1, NULL, '2026-06-30 07:35:13'),
(2, 'Main Course', NULL, 2, 1, NULL, '2026-06-30 07:35:13'),
(3, 'Desserts', NULL, 3, 1, NULL, '2026-06-30 07:35:13'),
(4, 'Beverages', NULL, 4, 1, NULL, '2026-06-30 07:35:13'),
(5, 'Breakfast', NULL, 5, 1, NULL, '2026-06-30 07:35:13'),
(6, 'Snacks', NULL, 6, 1, NULL, '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `guests`
--

CREATE TABLE `guests` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `city` varchar(100) DEFAULT NULL,
  `country` varchar(100) DEFAULT 'India',
  `nationality` varchar(100) DEFAULT NULL,
  `id_type` enum('aadhaar','passport','driving_license','pan','voter_id','other') DEFAULT NULL,
  `id_number` varchar(50) DEFAULT NULL,
  `id_doc_url` varchar(500) DEFAULT NULL,
  `photo_url` varchar(500) DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `gender` enum('male','female','other') DEFAULT NULL,
  `company_name` varchar(150) DEFAULT NULL,
  `gstin` varchar(20) DEFAULT NULL,
  `loyalty_points` int(10) UNSIGNED DEFAULT 0,
  `tier` enum('regular','vip','platinum') DEFAULT 'regular',
  `notes` text DEFAULT NULL,
  `is_blacklisted` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `guests`
--

INSERT INTO `guests` (`id`, `name`, `phone`, `email`, `address`, `city`, `country`, `nationality`, `id_type`, `id_number`, `id_doc_url`, `photo_url`, `date_of_birth`, `gender`, `company_name`, `gstin`, `loyalty_points`, `tier`, `notes`, `is_blacklisted`, `created_at`, `updated_at`) VALUES
(1, 'Amit Kumar', '9876543210', 'amit@email.com', NULL, NULL, 'India', 'Indian', 'aadhaar', '1234-5678-9012', NULL, NULL, NULL, NULL, NULL, NULL, 450, 'vip', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(2, 'Priya Singh', '9876543211', 'priya@email.com', NULL, NULL, 'India', 'Indian', 'passport', 'P1234567', NULL, NULL, NULL, NULL, NULL, NULL, 280, 'regular', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(3, 'Rahul Verma', '9876543212', 'rahul@email.com', NULL, NULL, 'India', 'Indian', 'aadhaar', '2345-6789-0123', NULL, NULL, NULL, NULL, NULL, NULL, 920, 'vip', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(4, 'Neha Gupta', '9876543213', 'neha@email.com', NULL, NULL, 'India', 'Indian', 'aadhaar', '3456-7890-1234', NULL, NULL, NULL, NULL, NULL, NULL, 180, 'regular', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(5, 'Vikram Sharma', '9876543214', 'vikram@email.com', NULL, NULL, 'India', 'Indian', 'passport', 'P2345678', NULL, NULL, NULL, NULL, NULL, NULL, 1650, 'platinum', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(6, 'Anita Patel', '9876543215', 'anita@email.com', NULL, NULL, 'India', 'Indian', 'aadhaar', '4567-8901-2345', NULL, NULL, NULL, NULL, NULL, NULL, 90, 'regular', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(7, 'Suresh Reddy', '9876543216', 'suresh@email.com', NULL, NULL, 'India', 'Indian', 'passport', 'P3456789', NULL, NULL, NULL, NULL, NULL, NULL, 780, 'vip', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(8, 'Kavitha Iyer', '9876543217', 'kavitha@email.com', NULL, NULL, 'India', 'Indian', 'aadhaar', '5678-9012-3456', NULL, NULL, NULL, NULL, NULL, NULL, 50, 'regular', NULL, 0, '2026-06-30 07:35:13', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `housekeeping_tasks`
--

CREATE TABLE `housekeeping_tasks` (
  `id` int(10) UNSIGNED NOT NULL,
  `room_id` int(10) UNSIGNED NOT NULL,
  `assigned_to` int(10) UNSIGNED DEFAULT NULL,
  `task_type` enum('checkout_clean','daily_clean','deep_clean','turndown','inspection') DEFAULT 'daily_clean',
  `status` enum('pending','in_progress','completed','skipped') DEFAULT 'pending',
  `priority` enum('low','normal','high','urgent') DEFAULT 'normal',
  `checklist` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`checklist`)),
  `notes` text DEFAULT NULL,
  `scheduled_for` date NOT NULL,
  `started_at` timestamp NULL DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `inventory_categories`
--

CREATE TABLE `inventory_categories` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` enum('kitchen','housekeeping','consumables','maintenance','other') NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `inventory_categories`
--

INSERT INTO `inventory_categories` (`id`, `name`, `description`, `created_at`) VALUES
(1, 'kitchen', NULL, '2026-06-30 07:35:13'),
(2, 'housekeeping', NULL, '2026-06-30 07:35:13'),
(3, 'consumables', NULL, '2026-06-30 07:35:13'),
(4, 'maintenance', NULL, '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `inventory_items`
--

CREATE TABLE `inventory_items` (
  `id` int(10) UNSIGNED NOT NULL,
  `category_id` int(10) UNSIGNED NOT NULL,
  `name` varchar(150) NOT NULL,
  `sku` varchar(50) DEFAULT NULL,
  `unit` varchar(20) NOT NULL DEFAULT 'pcs',
  `current_qty` decimal(10,2) DEFAULT 0.00,
  `min_qty` decimal(10,2) NOT NULL DEFAULT 0.00,
  `max_qty` decimal(10,2) DEFAULT NULL,
  `unit_cost` decimal(10,2) DEFAULT 0.00,
  `expiry_date` date DEFAULT NULL,
  `storage_location` varchar(100) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `inventory_items`
--

INSERT INTO `inventory_items` (`id`, `category_id`, `name`, `sku`, `unit`, `current_qty`, `min_qty`, `max_qty`, `unit_cost`, `expiry_date`, `storage_location`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 1, 'Rice (Basmati)', 'KIT001', 'kg', 45.00, 20.00, 100.00, 85.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(2, 1, 'Chicken', 'KIT002', 'kg', 8.00, 15.00, 50.00, 240.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(3, 1, 'Onions', 'KIT003', 'kg', 12.00, 10.00, 40.00, 35.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(4, 1, 'Tomatoes', 'KIT004', 'kg', 6.00, 8.00, 30.00, 45.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(5, 1, 'Cooking Oil', 'KIT005', 'liters', 15.00, 10.00, 40.00, 130.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(6, 1, 'Milk', 'KIT006', 'liters', 18.00, 20.00, 60.00, 60.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(7, 1, 'Paneer', 'KIT007', 'kg', 5.00, 8.00, 25.00, 320.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(8, 1, 'Basmati (Biryani)', 'KIT008', 'kg', 30.00, 15.00, 80.00, 90.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(9, 2, 'Toilet Paper', 'HK001', 'rolls', 120.00, 50.00, 300.00, 15.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(10, 2, 'Shampoo', 'HK002', 'bottles', 45.00, 30.00, 150.00, 80.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(11, 2, 'Towels', 'HK003', 'pcs', 38.00, 40.00, 120.00, 450.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(12, 2, 'Bed Sheets', 'HK004', 'sets', 22.00, 20.00, 80.00, 1200.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(13, 2, 'Pillow Covers', 'HK005', 'pcs', 55.00, 40.00, 150.00, 180.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(14, 3, 'Soap Bars', 'CN001', 'pcs', 200.00, 100.00, 400.00, 25.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(15, 3, 'Toothbrush', 'CN002', 'pcs', 80.00, 50.00, 200.00, 30.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(16, 3, 'Mineral Water', 'CN003', 'bottles', 150.00, 80.00, 300.00, 20.00, NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `invoices`
--

CREATE TABLE `invoices` (
  `id` int(10) UNSIGNED NOT NULL,
  `invoice_number` varchar(30) NOT NULL,
  `invoice_type` enum('room','restaurant','room_service','laundry','combined') NOT NULL,
  `booking_id` int(10) UNSIGNED DEFAULT NULL,
  `guest_id` int(10) UNSIGNED NOT NULL,
  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,
  `discount_amount` decimal(10,2) DEFAULT 0.00,
  `cgst_rate` decimal(5,2) DEFAULT 6.00,
  `sgst_rate` decimal(5,2) DEFAULT 6.00,
  `cgst_amount` decimal(10,2) DEFAULT 0.00,
  `sgst_amount` decimal(10,2) DEFAULT 0.00,
  `total_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `paid_amount` decimal(12,2) DEFAULT 0.00,
  `balance_due` decimal(12,2) GENERATED ALWAYS AS (`total_amount` - `paid_amount`) STORED,
  `status` enum('draft','issued','paid','partial','cancelled') DEFAULT 'draft',
  `notes` text DEFAULT NULL,
  `created_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `invoice_items`
--

CREATE TABLE `invoice_items` (
  `id` int(10) UNSIGNED NOT NULL,
  `invoice_id` int(10) UNSIGNED NOT NULL,
  `description` varchar(255) NOT NULL,
  `item_type` enum('room','food','room_service','laundry','tax','discount','other') NOT NULL,
  `quantity` decimal(8,2) DEFAULT 1.00,
  `unit_price` decimal(10,2) NOT NULL,
  `total` decimal(12,2) NOT NULL,
  `ref_id` int(10) UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `kot_items`
--

CREATE TABLE `kot_items` (
  `id` int(10) UNSIGNED NOT NULL,
  `kot_id` int(10) UNSIGNED NOT NULL,
  `menu_item_id` int(10) UNSIGNED NOT NULL,
  `variant_id` int(10) UNSIGNED DEFAULT NULL,
  `quantity` tinyint(3) UNSIGNED NOT NULL DEFAULT 1,
  `unit_price` decimal(8,2) NOT NULL,
  `discount` decimal(8,2) DEFAULT 0.00,
  `notes` varchar(255) DEFAULT NULL,
  `status` enum('pending','preparing','done','cancelled') DEFAULT 'pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `kot_orders`
--

CREATE TABLE `kot_orders` (
  `id` int(10) UNSIGNED NOT NULL,
  `kot_number` varchar(20) NOT NULL,
  `order_type` enum('dine_in','room_service','takeaway') DEFAULT 'dine_in',
  `table_id` int(10) UNSIGNED DEFAULT NULL,
  `booking_id` int(10) UNSIGNED DEFAULT NULL,
  `waiter_id` int(10) UNSIGNED DEFAULT NULL,
  `chef_id` int(10) UNSIGNED DEFAULT NULL,
  `status` enum('new','accepted','preparing','ready','served','cancelled') DEFAULT 'new',
  `priority` enum('normal','high','urgent') DEFAULT 'normal',
  `notes` text DEFAULT NULL,
  `cancelled_reason` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `accepted_at` timestamp NULL DEFAULT NULL,
  `ready_at` timestamp NULL DEFAULT NULL,
  `served_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `laundry_orders`
--

CREATE TABLE `laundry_orders` (
  `id` int(10) UNSIGNED NOT NULL,
  `order_number` varchar(20) NOT NULL,
  `booking_id` int(10) UNSIGNED DEFAULT NULL,
  `guest_id` int(10) UNSIGNED DEFAULT NULL,
  `items_detail` text NOT NULL,
  `item_count` tinyint(3) UNSIGNED DEFAULT 1,
  `amount` decimal(8,2) DEFAULT 0.00,
  `status` enum('pending','collected','in_wash','ready','delivered') DEFAULT 'pending',
  `pickup_time` datetime DEFAULT NULL,
  `delivery_time` datetime DEFAULT NULL,
  `actual_delivery` datetime DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `leaves`
--

CREATE TABLE `leaves` (
  `id` int(10) UNSIGNED NOT NULL,
  `staff_id` int(10) UNSIGNED NOT NULL,
  `leave_type` enum('sick','casual','earned','unpaid') NOT NULL,
  `from_date` date NOT NULL,
  `to_date` date NOT NULL,
  `reason` text DEFAULT NULL,
  `status` enum('pending','approved','rejected') DEFAULT 'pending',
  `approved_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `menu_items`
--

CREATE TABLE `menu_items` (
  `id` int(10) UNSIGNED NOT NULL,
  `category_id` int(10) UNSIGNED NOT NULL,
  `name` varchar(150) NOT NULL,
  `description` text DEFAULT NULL,
  `price` decimal(8,2) NOT NULL,
  `discount_price` decimal(8,2) DEFAULT NULL,
  `tax_rate` decimal(5,2) DEFAULT 5.00,
  `prep_time_mins` tinyint(3) UNSIGNED DEFAULT 15,
  `is_veg` tinyint(1) DEFAULT 1,
  `is_available` tinyint(1) DEFAULT 1,
  `image_url` varchar(500) DEFAULT NULL,
  `tags` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`tags`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `menu_items`
--

INSERT INTO `menu_items` (`id`, `category_id`, `name`, `description`, `price`, `discount_price`, `tax_rate`, `prep_time_mins`, `is_veg`, `is_available`, `image_url`, `tags`, `created_at`, `updated_at`) VALUES
(1, 1, 'Paneer Tikka', NULL, 280.00, NULL, 5.00, 20, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(2, 1, 'Veg Spring Roll', NULL, 220.00, NULL, 5.00, 15, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(3, 1, 'Chicken Tikka', NULL, 340.00, NULL, 5.00, 25, 0, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(4, 1, 'Crispy Corn', NULL, 180.00, NULL, 5.00, 12, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(5, 2, 'Butter Chicken', NULL, 380.00, NULL, 5.00, 25, 0, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(6, 2, 'Dal Makhani', NULL, 280.00, NULL, 5.00, 20, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(7, 2, 'Veg Biryani', NULL, 320.00, NULL, 5.00, 30, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(8, 2, 'Chicken Biryani', NULL, 380.00, NULL, 5.00, 30, 0, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(9, 2, 'Paneer Butter Masala', NULL, 320.00, NULL, 5.00, 20, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(10, 2, 'Kadai Chicken', NULL, 360.00, NULL, 5.00, 22, 0, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(11, 3, 'Gulab Jamun', NULL, 120.00, NULL, 5.00, 5, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(12, 3, 'Ice Cream Sundae', NULL, 180.00, NULL, 5.00, 5, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(13, 3, 'Ras Malai', NULL, 150.00, NULL, 5.00, 5, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(14, 4, 'Masala Chai', NULL, 60.00, NULL, 5.00, 5, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(15, 4, 'Fresh Lime Soda', NULL, 80.00, NULL, 5.00, 3, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(16, 4, 'Fresh Juice', NULL, 120.00, NULL, 5.00, 5, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(17, 4, 'Cold Coffee', NULL, 150.00, NULL, 5.00, 8, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(18, 5, 'English Breakfast', NULL, 320.00, NULL, 5.00, 20, 0, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(19, 5, 'Idli Sambhar', NULL, 150.00, NULL, 5.00, 15, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(20, 5, 'Poha', NULL, 100.00, NULL, 5.00, 10, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(21, 5, 'Paratha with Curd', NULL, 180.00, NULL, 5.00, 12, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(22, 6, 'Club Sandwich', NULL, 240.00, NULL, 5.00, 12, 0, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(23, 6, 'Veg Sandwich', NULL, 180.00, NULL, 5.00, 10, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(24, 6, 'French Fries', NULL, 160.00, NULL, 5.00, 8, 1, 1, NULL, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `menu_item_ingredients`
--

CREATE TABLE `menu_item_ingredients` (
  `id` int(10) UNSIGNED NOT NULL,
  `menu_item_id` int(10) UNSIGNED NOT NULL,
  `inventory_item_id` int(10) UNSIGNED NOT NULL,
  `quantity_used` decimal(8,4) NOT NULL,
  `unit` varchar(20) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `menu_variants`
--

CREATE TABLE `menu_variants` (
  `id` int(10) UNSIGNED NOT NULL,
  `item_id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `price` decimal(8,2) NOT NULL,
  `is_available` tinyint(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `night_audit_log`
--

CREATE TABLE `night_audit_log` (
  `id` int(10) UNSIGNED NOT NULL,
  `audit_date` date NOT NULL,
  `room_revenue` decimal(14,2) DEFAULT 0.00,
  `fnb_revenue` decimal(14,2) DEFAULT 0.00,
  `laundry_revenue` decimal(14,2) DEFAULT 0.00,
  `other_revenue` decimal(14,2) DEFAULT 0.00,
  `total_revenue` decimal(14,2) DEFAULT 0.00,
  `total_expenses` decimal(14,2) DEFAULT 0.00,
  `checkins_count` smallint(5) UNSIGNED DEFAULT 0,
  `checkouts_count` smallint(5) UNSIGNED DEFAULT 0,
  `occupancy_pct` decimal(5,2) DEFAULT 0.00,
  `performed_by` int(10) UNSIGNED DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `payments`
--

CREATE TABLE `payments` (
  `id` int(10) UNSIGNED NOT NULL,
  `invoice_id` int(10) UNSIGNED NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `payment_mode` enum('cash','upi','card','net_banking','cheque','credit','other') NOT NULL,
  `transaction_ref` varchar(100) DEFAULT NULL,
  `payment_date` datetime NOT NULL DEFAULT current_timestamp(),
  `received_by` int(10) UNSIGNED DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `permissions`
--

CREATE TABLE `permissions` (
  `id` int(10) UNSIGNED NOT NULL,
  `module` varchar(50) NOT NULL,
  `action` enum('view','create','edit','delete','export','approve') NOT NULL,
  `description` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `permissions`
--

INSERT INTO `permissions` (`id`, `module`, `action`, `description`) VALUES
(1, 'dashboard', 'view', 'View dashboard'),
(2, 'rooms', 'view', 'View rooms'),
(3, 'rooms', 'create', 'Add rooms'),
(4, 'rooms', 'edit', 'Edit rooms'),
(5, 'rooms', 'delete', 'Delete rooms'),
(6, 'bookings', 'view', 'View bookings'),
(7, 'bookings', 'create', 'Create bookings'),
(8, 'bookings', 'edit', 'Edit bookings'),
(9, 'bookings', 'delete', 'Cancel bookings'),
(10, 'guests', 'view', 'View guests'),
(11, 'guests', 'create', 'Add guests'),
(12, 'guests', 'edit', 'Edit guests'),
(13, 'restaurant', 'view', 'View restaurant'),
(14, 'restaurant', 'create', 'Create orders'),
(15, 'restaurant', 'edit', 'Edit orders'),
(16, 'kitchen', 'view', 'View KOT'),
(17, 'kitchen', 'edit', 'Update KOT status'),
(18, 'inventory', 'view', 'View inventory'),
(19, 'inventory', 'create', 'Add stock'),
(20, 'inventory', 'edit', 'Edit inventory'),
(21, 'staff', 'view', 'View staff'),
(22, 'staff', 'create', 'Add staff'),
(23, 'staff', 'edit', 'Edit staff'),
(24, 'billing', 'view', 'View billing'),
(25, 'billing', 'create', 'Create invoices'),
(26, 'billing', 'approve', 'Approve payments'),
(27, 'accounting', 'view', 'View accounting'),
(28, 'accounting', 'create', 'Add expenses'),
(29, 'reports', 'view', 'View reports'),
(30, 'reports', 'export', 'Export reports'),
(31, 'settings', 'view', 'View settings'),
(32, 'settings', 'edit', 'Edit settings');

-- --------------------------------------------------------

--
-- Table structure for table `refresh_tokens`
--

CREATE TABLE `refresh_tokens` (
  `id` int(10) UNSIGNED NOT NULL,
  `user_id` int(10) UNSIGNED NOT NULL,
  `token_hash` varchar(255) NOT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `refresh_tokens`
--

INSERT INTO `refresh_tokens` (`id`, `user_id`, `token_hash`, `expires_at`, `created_at`) VALUES
(13, 1, '998c69fe942dc929f6351b8182a13dcaf8960366fcc4f94ae9f24566cf005db3', '2026-07-08 01:37:20', '2026-07-01 07:07:20');

-- --------------------------------------------------------

--
-- Table structure for table `restaurant_tables`
--

CREATE TABLE `restaurant_tables` (
  `id` int(10) UNSIGNED NOT NULL,
  `table_number` varchar(10) NOT NULL,
  `capacity` tinyint(3) UNSIGNED NOT NULL DEFAULT 4,
  `section` varchar(50) DEFAULT NULL,
  `status` enum('available','occupied','reserved','cleaning') DEFAULT 'available',
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `restaurant_tables`
--

INSERT INTO `restaurant_tables` (`id`, `table_number`, `capacity`, `section`, `status`, `is_active`, `created_at`) VALUES
(1, 'T1', 2, 'Main Hall', 'occupied', 1, '2026-06-30 07:35:13'),
(2, 'T2', 4, 'Main Hall', 'available', 1, '2026-06-30 07:35:13'),
(3, 'T3', 4, 'Main Hall', 'occupied', 1, '2026-06-30 07:35:13'),
(4, 'T4', 6, 'Main Hall', 'reserved', 1, '2026-06-30 07:35:13'),
(5, 'T5', 4, 'Main Hall', 'occupied', 1, '2026-06-30 07:35:13'),
(6, 'T6', 2, 'Window', 'available', 1, '2026-06-30 07:35:13'),
(7, 'T7', 8, 'Banquet', 'occupied', 1, '2026-06-30 07:35:13'),
(8, 'T8', 6, 'Banquet', 'available', 1, '2026-06-30 07:35:13'),
(9, 'T9', 4, 'Window', 'available', 1, '2026-06-30 07:35:13'),
(10, 'T10', 4, 'Window', 'reserved', 1, '2026-06-30 07:35:13'),
(11, 'T11', 2, 'Terrace', 'occupied', 1, '2026-06-30 07:35:13'),
(12, 'T12', 6, 'Terrace', 'available', 1, '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `roles`
--

CREATE TABLE `roles` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` enum('owner','manager','receptionist','cashier','waiter','chef','housekeeping','accountant') NOT NULL,
  `display_name` varchar(50) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `roles`
--

INSERT INTO `roles` (`id`, `name`, `display_name`, `description`, `created_at`) VALUES
(1, 'owner', 'Owner', NULL, '2026-06-30 07:35:13'),
(2, 'manager', 'Manager', NULL, '2026-06-30 07:35:13'),
(3, 'receptionist', 'Receptionist', NULL, '2026-06-30 07:35:13'),
(4, 'cashier', 'Cashier', NULL, '2026-06-30 07:35:13'),
(5, 'waiter', 'Waiter', NULL, '2026-06-30 07:35:13'),
(6, 'chef', 'Chef', NULL, '2026-06-30 07:35:13'),
(7, 'housekeeping', 'Housekeeping Staff', NULL, '2026-06-30 07:35:13'),
(8, 'accountant', 'Accountant', NULL, '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `role_permissions`
--

CREATE TABLE `role_permissions` (
  `role_id` int(10) UNSIGNED NOT NULL,
  `permission_id` int(10) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `role_permissions`
--

INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(1, 1),
(1, 2),
(1, 3),
(1, 4),
(1, 5),
(1, 6),
(1, 7),
(1, 8),
(1, 9),
(1, 10),
(1, 11),
(1, 12),
(1, 13),
(1, 14),
(1, 15),
(1, 16),
(1, 17),
(1, 18),
(1, 19),
(1, 20),
(1, 21),
(1, 22),
(1, 23),
(1, 24),
(1, 25),
(1, 26),
(1, 27),
(1, 28),
(1, 29),
(1, 30),
(1, 31),
(1, 32),
(2, 1),
(2, 2),
(2, 3),
(2, 4),
(2, 5),
(2, 6),
(2, 7),
(2, 8),
(2, 9),
(2, 10),
(2, 11),
(2, 12),
(2, 13),
(2, 14),
(2, 15),
(2, 16),
(2, 17),
(2, 18),
(2, 19),
(2, 20),
(2, 21),
(2, 22),
(2, 23),
(2, 24),
(2, 25),
(2, 26),
(2, 27),
(2, 28),
(2, 29),
(2, 30),
(2, 31),
(3, 1),
(3, 2),
(3, 3),
(3, 4),
(3, 6),
(3, 7),
(3, 8),
(3, 10),
(3, 11),
(3, 12),
(3, 24),
(3, 25),
(3, 31),
(4, 1),
(4, 24),
(4, 25),
(4, 26),
(4, 27),
(4, 28),
(4, 29),
(4, 31),
(5, 13),
(5, 14),
(5, 15),
(5, 16),
(5, 17),
(5, 31),
(6, 16),
(6, 17),
(6, 18),
(6, 20),
(6, 31),
(7, 2),
(7, 4),
(7, 31),
(8, 24),
(8, 25),
(8, 27),
(8, 28),
(8, 29),
(8, 30),
(8, 31);

-- --------------------------------------------------------

--
-- Table structure for table `rooms`
--

CREATE TABLE `rooms` (
  `id` int(10) UNSIGNED NOT NULL,
  `room_number` varchar(10) NOT NULL,
  `room_type_id` int(10) UNSIGNED NOT NULL,
  `floor` tinyint(3) UNSIGNED NOT NULL,
  `status` enum('available','occupied','reserved','cleaning','maintenance','out_of_service') DEFAULT 'available',
  `current_rate` decimal(10,2) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `rooms`
--

INSERT INTO `rooms` (`id`, `room_number`, `room_type_id`, `floor`, `status`, `current_rate`, `description`, `is_active`, `created_at`, `updated_at`) VALUES
(1, '101', 1, 1, 'occupied', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(2, '102', 1, 1, 'occupied', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 08:29:51'),
(3, '103', 2, 1, 'reserved', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(4, '104', 2, 1, 'cleaning', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(5, '105', 1, 1, 'available', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(6, '201', 3, 2, 'occupied', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(7, '202', 3, 2, 'occupied', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(8, '203', 4, 2, 'available', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(9, '204', 4, 2, 'maintenance', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(10, '205', 1, 2, 'available', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(11, '301', 5, 3, 'occupied', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(12, '302', 5, 3, 'reserved', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(13, '303', 6, 3, 'available', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(14, '304', 6, 3, 'occupied', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(15, '305', 3, 3, 'available', NULL, NULL, 1, '2026-06-30 07:35:13', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `room_images`
--

CREATE TABLE `room_images` (
  `id` int(10) UNSIGNED NOT NULL,
  `room_id` int(10) UNSIGNED NOT NULL,
  `url` varchar(500) NOT NULL,
  `caption` varchar(255) DEFAULT NULL,
  `is_primary` tinyint(1) DEFAULT 0,
  `sort_order` tinyint(3) UNSIGNED DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `room_types`
--

CREATE TABLE `room_types` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `base_rate` decimal(10,2) NOT NULL,
  `max_adults` tinyint(3) UNSIGNED DEFAULT 2,
  `max_children` tinyint(3) UNSIGNED DEFAULT 2,
  `amenities` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`amenities`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `room_types`
--

INSERT INTO `room_types` (`id`, `name`, `description`, `base_rate`, `max_adults`, `max_children`, `amenities`, `created_at`) VALUES
(1, 'Standard', 'Comfortable standard room', 2500.00, 2, 1, '[\"AC\",\"TV\",\"WiFi\",\"Geyser\",\"Wardrobe\"]', '2026-06-30 07:35:13'),
(2, 'Deluxe', 'Spacious deluxe room', 4500.00, 2, 2, '[\"AC\",\"LED TV\",\"WiFi\",\"Mini Fridge\",\"Geyser\",\"Safe\",\"Wardrobe\"]', '2026-06-30 07:35:13'),
(3, 'Premium Deluxe', 'Premium room with city view', 6500.00, 2, 2, '[\"AC\",\"55 inch TV\",\"WiFi\",\"Mini Bar\",\"Geyser\",\"Safe\",\"Bathtub\",\"Balcony\"]', '2026-06-30 07:35:13'),
(4, 'Executive', 'Executive business room', 8500.00, 2, 1, '[\"AC\",\"55 inch TV\",\"WiFi\",\"Mini Bar\",\"Geyser\",\"Safe\",\"Work Desk\",\"City View\"]', '2026-06-30 07:35:13'),
(5, 'Family Suite', 'Spacious family suite', 12000.00, 4, 3, '[\"AC\",\"2x TV\",\"WiFi\",\"Mini Bar\",\"Kitchenette\",\"2 Bathrooms\",\"Living Area\"]', '2026-06-30 07:35:13'),
(6, 'Luxury Suite', 'Premium luxury suite', 18000.00, 4, 2, '[\"AC\",\"65 inch TV\",\"WiFi\",\"Full Bar\",\"Jacuzzi\",\"2 Bathrooms\",\"Living Room\",\"Dining\",\"Terrace\"]', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `staff`
--

CREATE TABLE `staff` (
  `id` int(10) UNSIGNED NOT NULL,
  `user_id` int(10) UNSIGNED DEFAULT NULL,
  `department_id` int(10) UNSIGNED NOT NULL,
  `employee_code` varchar(20) NOT NULL,
  `name` varchar(100) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `aadhaar_number` varchar(20) DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `date_of_joining` date NOT NULL,
  `salary` decimal(10,2) DEFAULT NULL,
  `shift` enum('morning','afternoon','evening','night') DEFAULT 'morning',
  `is_active` tinyint(1) DEFAULT 1,
  `photo_url` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `staff`
--

INSERT INTO `staff` (`id`, `user_id`, `department_id`, `employee_code`, `name`, `phone`, `email`, `address`, `aadhaar_number`, `date_of_birth`, `date_of_joining`, `salary`, `shift`, `is_active`, `photo_url`, `created_at`, `updated_at`) VALUES
(1, 1, 1, 'EMP001', 'Raj Sharma', '9800000001', NULL, NULL, NULL, NULL, '2020-01-15', 75000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(2, 2, 2, 'EMP002', 'Priya Nair', '9800000002', NULL, NULL, NULL, NULL, '2021-03-20', 35000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(3, 3, 3, 'EMP003', 'Mohan Das', '9800000003', NULL, NULL, NULL, NULL, '2022-06-01', 22000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(4, 4, 4, 'EMP004', 'Lakshmi Kumar', '9800000004', NULL, NULL, NULL, NULL, '2021-09-15', 40000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(5, 5, 3, 'EMP005', 'Ravi Shankar', '9800000005', NULL, NULL, NULL, NULL, '2022-11-01', 22000.00, 'afternoon', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(6, 6, 5, 'EMP006', 'Anita Reddy', '9800000006', NULL, NULL, NULL, NULL, '2023-02-10', 18000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(7, 7, 6, 'EMP007', 'Sunil Mehta', '9800000007', NULL, NULL, NULL, NULL, '2021-07-01', 32000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(8, 8, 6, 'EMP008', 'Kavya Patel', '9800000008', NULL, NULL, NULL, NULL, '2020-12-01', 45000.00, 'morning', 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `stock_transactions`
--

CREATE TABLE `stock_transactions` (
  `id` int(10) UNSIGNED NOT NULL,
  `item_id` int(10) UNSIGNED NOT NULL,
  `transaction_type` enum('purchase','consumption','wastage','adjustment','return') NOT NULL,
  `quantity` decimal(10,2) NOT NULL,
  `unit_cost` decimal(10,2) DEFAULT NULL,
  `total_cost` decimal(12,2) DEFAULT NULL,
  `supplier_id` int(10) UNSIGNED DEFAULT NULL,
  `reference_id` int(10) UNSIGNED DEFAULT NULL,
  `reference_type` varchar(50) DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `performed_by` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `suppliers`
--

CREATE TABLE `suppliers` (
  `id` int(10) UNSIGNED NOT NULL,
  `name` varchar(150) NOT NULL,
  `contact` varchar(100) DEFAULT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `gstin` varchar(20) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(10) UNSIGNED NOT NULL,
  `role_id` int(10) UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `avatar_url` varchar(500) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `last_login_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `role_id`, `name`, `email`, `phone`, `password_hash`, `avatar_url`, `is_active`, `last_login_at`, `created_at`, `updated_at`) VALUES
(1, 2, 'Raj Sharma', 'raj@luxstay.in', '9800000001', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG', NULL, 1, '2026-07-01 07:07:20', '2026-06-30 07:35:13', '2026-07-01 07:07:20'),
(2, 3, 'Priya Nair', 'priya@luxstay.in', '9800000002', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 08:20:48'),
(3, 5, 'Mohan Das', 'mohan@luxstay.in', '9800000003', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiBDGnE6UdkNq.5O9XmGf8s3Wqgi', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(4, 6, 'Lakshmi Kumar', 'lakshmi@luxstay.in', '9800000004', '$2a$12$1XydlfsqPAp.tL/.Ao/EhOPuD0kX8fOHo/7dadxCaMdUv/5iQoJoG', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 08:20:48'),
(5, 5, 'Ravi Shankar', 'ravi@luxstay.in', '9800000005', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiBDGnE6UdkNq.5O9XmGf8s3Wqgi', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(6, 7, 'Anita Reddy', 'anita@luxstay.in', '9800000006', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiBDGnE6UdkNq.5O9XmGf8s3Wqgi', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(7, 4, 'Sunil Mehta', 'sunil@luxstay.in', '9800000007', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiBDGnE6UdkNq.5O9XmGf8s3Wqgi', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13'),
(8, 8, 'Kavya Patel', 'kavya@luxstay.in', '9800000008', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiBDGnE6UdkNq.5O9XmGf8s3Wqgi', NULL, 1, NULL, '2026-06-30 07:35:13', '2026-06-30 07:35:13');

-- --------------------------------------------------------

--
-- Table structure for table `whatsapp_logs`
--

CREATE TABLE `whatsapp_logs` (
  `id` int(10) UNSIGNED NOT NULL,
  `guest_id` int(10) UNSIGNED DEFAULT NULL,
  `phone` varchar(20) NOT NULL,
  `message_type` enum('booking_confirm','checkin_confirm','checkout','invoice','payment_receipt','reminder','custom') NOT NULL,
  `template_name` varchar(100) DEFAULT NULL,
  `message_body` text DEFAULT NULL,
  `status` enum('queued','sent','delivered','failed','read') DEFAULT 'queued',
  `provider_msg_id` varchar(100) DEFAULT NULL,
  `error_message` text DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `ai_predictions`
--
ALTER TABLE `ai_predictions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_ai_date` (`prediction_date`),
  ADD KEY `idx_ai_type` (`type`);

--
-- Indexes for table `attendance`
--
ALTER TABLE `attendance`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_attendance` (`staff_id`,`date`),
  ADD KEY `idx_att_date` (`date`);

--
-- Indexes for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_al_user` (`user_id`),
  ADD KEY `idx_al_module` (`module`),
  ADD KEY `idx_al_created` (`created_at`);

--
-- Indexes for table `bookings`
--
ALTER TABLE `bookings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `booking_ref` (`booking_ref`),
  ADD KEY `idx_bk_guest` (`guest_id`),
  ADD KEY `idx_bk_room` (`room_id`),
  ADD KEY `idx_bk_dates` (`checkin_date`,`checkout_date`),
  ADD KEY `idx_bk_status` (`status`),
  ADD KEY `idx_bk_ref` (`booking_ref`),
  ADD KEY `fk_bk_creator` (`created_by`),
  ADD KEY `fk_bk_group` (`group_id`);

--
-- Indexes for table `booking_groups`
--
ALTER TABLE `booking_groups`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `group_ref` (`group_ref`);

--
-- Indexes for table `departments`
--
ALTER TABLE `departments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `dynamic_pricing`
--
ALTER TABLE `dynamic_pricing`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_dp_user` (`created_by`),
  ADD KEY `idx_dp_dates` (`from_date`,`to_date`),
  ADD KEY `idx_dp_type` (`room_type_id`);

--
-- Indexes for table `expenses`
--
ALTER TABLE `expenses`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_exp_date` (`expense_date`),
  ADD KEY `idx_exp_category` (`category_id`),
  ADD KEY `fk_exp_approver` (`approved_by`),
  ADD KEY `fk_exp_creator` (`created_by`);

--
-- Indexes for table `expense_categories`
--
ALTER TABLE `expense_categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `food_categories`
--
ALTER TABLE `food_categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `guests`
--
ALTER TABLE `guests`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_guest_phone` (`phone`),
  ADD KEY `idx_guest_email` (`email`),
  ADD KEY `idx_guest_tier` (`tier`);
ALTER TABLE `guests` ADD FULLTEXT KEY `idx_guest_name` (`name`);

--
-- Indexes for table `housekeeping_tasks`
--
ALTER TABLE `housekeeping_tasks`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_hk_staff` (`assigned_to`),
  ADD KEY `idx_hk_room` (`room_id`),
  ADD KEY `idx_hk_date` (`scheduled_for`),
  ADD KEY `idx_hk_status` (`status`);

--
-- Indexes for table `inventory_categories`
--
ALTER TABLE `inventory_categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `inventory_items`
--
ALTER TABLE `inventory_items`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `sku` (`sku`),
  ADD KEY `idx_inv_category` (`category_id`),
  ADD KEY `idx_inv_qty` (`current_qty`);

--
-- Indexes for table `invoices`
--
ALTER TABLE `invoices`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `invoice_number` (`invoice_number`),
  ADD KEY `idx_inv_booking` (`booking_id`),
  ADD KEY `idx_inv_guest` (`guest_id`),
  ADD KEY `idx_inv_status` (`status`),
  ADD KEY `idx_inv_number` (`invoice_number`),
  ADD KEY `fk_inv_creator` (`created_by`);

--
-- Indexes for table `invoice_items`
--
ALTER TABLE `invoice_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_ii_invoice` (`invoice_id`);

--
-- Indexes for table `kot_items`
--
ALTER TABLE `kot_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_koti_item` (`menu_item_id`),
  ADD KEY `fk_koti_variant` (`variant_id`),
  ADD KEY `idx_koti_kot` (`kot_id`);

--
-- Indexes for table `kot_orders`
--
ALTER TABLE `kot_orders`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `kot_number` (`kot_number`),
  ADD KEY `idx_kot_status` (`status`),
  ADD KEY `idx_kot_table` (`table_id`),
  ADD KEY `idx_kot_booking` (`booking_id`),
  ADD KEY `idx_kot_created` (`created_at`),
  ADD KEY `fk_kot_waiter` (`waiter_id`),
  ADD KEY `fk_kot_chef` (`chef_id`);

--
-- Indexes for table `laundry_orders`
--
ALTER TABLE `laundry_orders`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `order_number` (`order_number`),
  ADD KEY `fk_laun_guest` (`guest_id`),
  ADD KEY `fk_laun_user` (`created_by`),
  ADD KEY `idx_laun_booking` (`booking_id`),
  ADD KEY `idx_laun_status` (`status`),
  ADD KEY `idx_laun_date` (`created_at`);

--
-- Indexes for table `leaves`
--
ALTER TABLE `leaves`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_leave_approver` (`approved_by`),
  ADD KEY `idx_leave_staff` (`staff_id`),
  ADD KEY `idx_leave_dates` (`from_date`,`to_date`);

--
-- Indexes for table `menu_items`
--
ALTER TABLE `menu_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_mi_category` (`category_id`),
  ADD KEY `idx_mi_available` (`is_available`);

--
-- Indexes for table `menu_item_ingredients`
--
ALTER TABLE `menu_item_ingredients`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_mii` (`menu_item_id`,`inventory_item_id`),
  ADD KEY `fk_mii_inv` (`inventory_item_id`);

--
-- Indexes for table `menu_variants`
--
ALTER TABLE `menu_variants`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_mv_item` (`item_id`);

--
-- Indexes for table `night_audit_log`
--
ALTER TABLE `night_audit_log`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `audit_date` (`audit_date`),
  ADD KEY `fk_nal_user` (`performed_by`);

--
-- Indexes for table `payments`
--
ALTER TABLE `payments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_pay_user` (`received_by`),
  ADD KEY `idx_pay_invoice` (`invoice_id`),
  ADD KEY `idx_pay_date` (`payment_date`),
  ADD KEY `idx_pay_mode` (`payment_mode`);

--
-- Indexes for table `permissions`
--
ALTER TABLE `permissions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_module_action` (`module`,`action`);

--
-- Indexes for table `refresh_tokens`
--
ALTER TABLE `refresh_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `token_hash` (`token_hash`),
  ADD KEY `idx_rt_user` (`user_id`);

--
-- Indexes for table `restaurant_tables`
--
ALTER TABLE `restaurant_tables`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `table_number` (`table_number`);

--
-- Indexes for table `roles`
--
ALTER TABLE `roles`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `role_permissions`
--
ALTER TABLE `role_permissions`
  ADD PRIMARY KEY (`role_id`,`permission_id`),
  ADD KEY `fk_rp_perm` (`permission_id`);

--
-- Indexes for table `rooms`
--
ALTER TABLE `rooms`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `room_number` (`room_number`),
  ADD KEY `idx_rooms_type` (`room_type_id`),
  ADD KEY `idx_rooms_status` (`status`),
  ADD KEY `idx_rooms_floor` (`floor`);

--
-- Indexes for table `room_images`
--
ALTER TABLE `room_images`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_ri_room` (`room_id`);

--
-- Indexes for table `room_types`
--
ALTER TABLE `room_types`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `staff`
--
ALTER TABLE `staff`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `employee_code` (`employee_code`),
  ADD UNIQUE KEY `user_id` (`user_id`),
  ADD KEY `idx_staff_dept` (`department_id`),
  ADD KEY `idx_staff_user` (`user_id`);

--
-- Indexes for table `stock_transactions`
--
ALTER TABLE `stock_transactions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_st_supplier` (`supplier_id`),
  ADD KEY `fk_st_user` (`performed_by`),
  ADD KEY `idx_st_item` (`item_id`),
  ADD KEY `idx_st_type` (`transaction_type`),
  ADD KEY `idx_st_date` (`created_at`);

--
-- Indexes for table `suppliers`
--
ALTER TABLE `suppliers`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `idx_users_role` (`role_id`),
  ADD KEY `idx_users_email` (`email`);

--
-- Indexes for table `whatsapp_logs`
--
ALTER TABLE `whatsapp_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_wa_guest` (`guest_id`),
  ADD KEY `idx_wa_status` (`status`),
  ADD KEY `idx_wa_type` (`message_type`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `ai_predictions`
--
ALTER TABLE `ai_predictions`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `attendance`
--
ALTER TABLE `attendance`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `audit_logs`
--
ALTER TABLE `audit_logs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `bookings`
--
ALTER TABLE `bookings`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `booking_groups`
--
ALTER TABLE `booking_groups`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `departments`
--
ALTER TABLE `departments`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `dynamic_pricing`
--
ALTER TABLE `dynamic_pricing`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `expenses`
--
ALTER TABLE `expenses`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `expense_categories`
--
ALTER TABLE `expense_categories`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `food_categories`
--
ALTER TABLE `food_categories`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `guests`
--
ALTER TABLE `guests`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `housekeeping_tasks`
--
ALTER TABLE `housekeeping_tasks`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `inventory_categories`
--
ALTER TABLE `inventory_categories`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `inventory_items`
--
ALTER TABLE `inventory_items`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT for table `invoices`
--
ALTER TABLE `invoices`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `invoice_items`
--
ALTER TABLE `invoice_items`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `kot_items`
--
ALTER TABLE `kot_items`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `kot_orders`
--
ALTER TABLE `kot_orders`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `laundry_orders`
--
ALTER TABLE `laundry_orders`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `leaves`
--
ALTER TABLE `leaves`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `menu_items`
--
ALTER TABLE `menu_items`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=25;

--
-- AUTO_INCREMENT for table `menu_item_ingredients`
--
ALTER TABLE `menu_item_ingredients`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `menu_variants`
--
ALTER TABLE `menu_variants`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `night_audit_log`
--
ALTER TABLE `night_audit_log`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `payments`
--
ALTER TABLE `payments`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `permissions`
--
ALTER TABLE `permissions`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=33;

--
-- AUTO_INCREMENT for table `refresh_tokens`
--
ALTER TABLE `refresh_tokens`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- AUTO_INCREMENT for table `restaurant_tables`
--
ALTER TABLE `restaurant_tables`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT for table `roles`
--
ALTER TABLE `roles`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `rooms`
--
ALTER TABLE `rooms`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=16;

--
-- AUTO_INCREMENT for table `room_images`
--
ALTER TABLE `room_images`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `room_types`
--
ALTER TABLE `room_types`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `staff`
--
ALTER TABLE `staff`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `stock_transactions`
--
ALTER TABLE `stock_transactions`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `suppliers`
--
ALTER TABLE `suppliers`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `whatsapp_logs`
--
ALTER TABLE `whatsapp_logs`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `attendance`
--
ALTER TABLE `attendance`
  ADD CONSTRAINT `fk_att_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD CONSTRAINT `fk_al_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `bookings`
--
ALTER TABLE `bookings`
  ADD CONSTRAINT `fk_bk_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_bk_group` FOREIGN KEY (`group_id`) REFERENCES `booking_groups` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_bk_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`),
  ADD CONSTRAINT `fk_bk_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`);

--
-- Constraints for table `dynamic_pricing`
--
ALTER TABLE `dynamic_pricing`
  ADD CONSTRAINT `fk_dp_type` FOREIGN KEY (`room_type_id`) REFERENCES `room_types` (`id`),
  ADD CONSTRAINT `fk_dp_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `expenses`
--
ALTER TABLE `expenses`
  ADD CONSTRAINT `fk_exp_approver` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_exp_cat` FOREIGN KEY (`category_id`) REFERENCES `expense_categories` (`id`),
  ADD CONSTRAINT `fk_exp_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `housekeeping_tasks`
--
ALTER TABLE `housekeeping_tasks`
  ADD CONSTRAINT `fk_hk_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`),
  ADD CONSTRAINT `fk_hk_staff` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `inventory_items`
--
ALTER TABLE `inventory_items`
  ADD CONSTRAINT `fk_inv_cat` FOREIGN KEY (`category_id`) REFERENCES `inventory_categories` (`id`);

--
-- Constraints for table `invoices`
--
ALTER TABLE `invoices`
  ADD CONSTRAINT `fk_inv_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_inv_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_inv_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`);

--
-- Constraints for table `invoice_items`
--
ALTER TABLE `invoice_items`
  ADD CONSTRAINT `fk_ii_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `kot_items`
--
ALTER TABLE `kot_items`
  ADD CONSTRAINT `fk_koti_item` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items` (`id`),
  ADD CONSTRAINT `fk_koti_kot` FOREIGN KEY (`kot_id`) REFERENCES `kot_orders` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_koti_variant` FOREIGN KEY (`variant_id`) REFERENCES `menu_variants` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `kot_orders`
--
ALTER TABLE `kot_orders`
  ADD CONSTRAINT `fk_kot_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_kot_chef` FOREIGN KEY (`chef_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_kot_table` FOREIGN KEY (`table_id`) REFERENCES `restaurant_tables` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_kot_waiter` FOREIGN KEY (`waiter_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `laundry_orders`
--
ALTER TABLE `laundry_orders`
  ADD CONSTRAINT `fk_laun_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_laun_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_laun_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `leaves`
--
ALTER TABLE `leaves`
  ADD CONSTRAINT `fk_leave_approver` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_leave_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `menu_items`
--
ALTER TABLE `menu_items`
  ADD CONSTRAINT `fk_mi_cat` FOREIGN KEY (`category_id`) REFERENCES `food_categories` (`id`);

--
-- Constraints for table `menu_item_ingredients`
--
ALTER TABLE `menu_item_ingredients`
  ADD CONSTRAINT `fk_mii_inv` FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items` (`id`),
  ADD CONSTRAINT `fk_mii_menu` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `menu_variants`
--
ALTER TABLE `menu_variants`
  ADD CONSTRAINT `fk_mv_item` FOREIGN KEY (`item_id`) REFERENCES `menu_items` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `night_audit_log`
--
ALTER TABLE `night_audit_log`
  ADD CONSTRAINT `fk_nal_user` FOREIGN KEY (`performed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `payments`
--
ALTER TABLE `payments`
  ADD CONSTRAINT `fk_pay_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`),
  ADD CONSTRAINT `fk_pay_user` FOREIGN KEY (`received_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `refresh_tokens`
--
ALTER TABLE `refresh_tokens`
  ADD CONSTRAINT `fk_rt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `role_permissions`
--
ALTER TABLE `role_permissions`
  ADD CONSTRAINT `fk_rp_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `rooms`
--
ALTER TABLE `rooms`
  ADD CONSTRAINT `fk_rooms_type` FOREIGN KEY (`room_type_id`) REFERENCES `room_types` (`id`);

--
-- Constraints for table `room_images`
--
ALTER TABLE `room_images`
  ADD CONSTRAINT `fk_ri_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `staff`
--
ALTER TABLE `staff`
  ADD CONSTRAINT `fk_staff_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`),
  ADD CONSTRAINT `fk_staff_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `stock_transactions`
--
ALTER TABLE `stock_transactions`
  ADD CONSTRAINT `fk_st_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items` (`id`),
  ADD CONSTRAINT `fk_st_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_st_user` FOREIGN KEY (`performed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`);

--
-- Constraints for table `whatsapp_logs`
--
ALTER TABLE `whatsapp_logs`
  ADD CONSTRAINT `fk_wa_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
