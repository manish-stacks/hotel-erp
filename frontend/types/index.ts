// types/index.ts

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: 'owner' | 'manager' | 'receptionist' | 'cashier' | 'waiter' | 'chef' | 'housekeeping' | 'accountant';
  permissions: Permission[];
  last_login_at?: string;
}

export interface Permission {
  module: string;
  action: string;
}

export interface Room {
  id: number;
  room_number: string;
  floor: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning' | 'maintenance' | 'out_of_service';
  current_rate?: number;
  type_id: number;
  type_name: string;
  base_rate: number;
  amenities: string[];
  current_guest?: {
    id: number;
    name: string;
    phone: string;
    booking_id: number;
    booking_ref: string;
    checkin_date: string;
    checkout_date: string;
  };
}

export interface RoomType {
  id: number;
  name: string;
  base_rate: number;
  max_adults: number;
  max_children: number;
  amenities: string[];
  description?: string;
}

export interface Guest {
  id: number;
  name: string;
  phone: string;
  email?: string;
  nationality?: string;
  id_type?: string;
  id_number?: string;
  tier: 'regular' | 'vip' | 'platinum';
  loyalty_points: number;
  total_bookings?: number;
  total_spent?: number;
  created_at: string;
}

export interface Booking {
  id: number;
  booking_ref: string;
  status: 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled' | 'no_show';
  booking_type: 'walkin' | 'advance' | 'group' | 'online';
  checkin_date: string;
  checkout_date: string;
  actual_checkin?: string;
  actual_checkout?: string;
  adults: number;
  children: number;
  nights: number;
  room_rate: number;
  total_room_amount: number;
  advance_paid: number;
  guest_id: number;
  guest_name: string;
  guest_phone: string;
  tier: string;
  room_number: string;
  room_type: string;
  special_requests?: string;
  created_at: string;
}

export interface MenuItem {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  description?: string;
  price: number;
  prep_time_mins: number;
  is_veg: boolean;
  is_available: boolean;
  image_url?: string;
  tax_rate: number;
}

export interface KotOrder {
  id: number;
  kot_number: string;
  status: 'new' | 'accepted' | 'preparing' | 'ready' | 'served' | 'cancelled';
  order_type: 'dine_in' | 'room_service' | 'takeaway';
  priority: 'normal' | 'high' | 'urgent';
  table_number?: string;
  waiter_name?: string;
  age_minutes?: number;
  notes?: string;
  created_at: string;
  items: KotItem[];
}

export interface KotItem {
  id: number;
  item_name: string;
  variant_name?: string;
  quantity: number;
  unit_price: number;
  notes?: string;
  status: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  invoice_type: string;
  status: 'draft' | 'issued' | 'paid' | 'partial' | 'cancelled';
  subtotal: number;
  cgst_amount: number;
  sgst_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  guest_name: string;
  guest_phone: string;
  booking_ref?: string;
  room_number?: string;
  created_at: string;
}

export interface InventoryItem {
  id: number;
  name: string;
  sku?: string;
  unit: string;
  current_qty: number;
  min_qty: number;
  max_qty?: number;
  unit_cost: number;
  category_name: string;
}

export interface StaffMember {
  id: number;
  employee_code: string;
  name: string;
  phone: string;
  email?: string;
  dept_name: string;
  role?: string;
  shift: string;
  date_of_joining: string;
  salary?: number;
  today_status?: string;
}

export interface RestaurantTable {
  id: number;
  table_number: string;
  capacity: number;
  section: string;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  current_bill: number;
}

export interface DashboardStats {
  rooms: {
    total: number;
    occupied: number;
    available: number;
    reserved: number;
    cleaning: number;
    maintenance: number;
    occupancy_pct: number;
  };
  bookings: {
    inhouse: number;
    checkins_today: number;
    checkouts_today: number;
  };
  revenue: {
    today: number;
    mtd: number;
  };
  restaurant: { active_kots: number };
  pending_payments: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
