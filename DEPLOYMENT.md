# LuxStay Hotel ERP — Complete Deployment Guide

## Project Structure
```
luxstay/
├── backend/
│   ├── src/
│   │   ├── server.js               ← Express entry point
│   │   ├── config/
│   │   │   └── database.js         ← MySQL pool
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── roomsController.js
│   │   │   ├── bookingsController.js
│   │   │   ├── kotController.js
│   │   │   ├── guestsController.js
│   │   │   ├── restaurantController.js
│   │   │   ├── inventoryController.js
│   │   │   ├── billingController.js
│   │   │   ├── staffController.js
│   │   │   ├── housekeepingController.js
│   │   │   ├── laundryController.js
│   │   │   ├── whatsappController.js
│   │   │   └── dashboardController.js
│   │   ├── middleware/
│   │   │   ├── auth.js             ← JWT + RBAC
│   │   │   └── errorHandler.js
│   │   ├── routes/
│   │   │   └── index.js            ← All routes
│   │   └── utils/
│   │       ├── logger.js
│   │       ├── jwt.js
│   │       ├── response.js
│   │       └── nightAudit.js       ← Cron jobs
│   ├── migrations/
│   │   ├── 001_schema.sql          ← All 24 tables
│   │   └── 002_seeds.sql           ← Sample data
│   ├── package.json
│   └── .env.example
└── frontend/                       ← Next.js 15 app (see frontend guide)
```

---

## 1. Prerequisites

- Node.js ≥ 18.0
- MySQL 8.0+
- npm or yarn
- (Optional) PM2 for production

---

## 2. Database Setup

```sql
-- As MySQL root
CREATE USER 'luxstay_user'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON luxstay.* TO 'luxstay_user'@'localhost';
FLUSH PRIVILEGES;
```

```bash
# Run migrations
mysql -u root -p < backend/migrations/001_schema.sql
mysql -u root -p < backend/migrations/002_seeds.sql
```

---

## 3. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your values

npm install
npm run dev          # Development
npm start            # Production
```

### Default Login Credentials
All staff default password: `Password@123`

| Email                  | Role         |
|------------------------|--------------|
| raj@luxstay.in         | Manager      |
| priya@luxstay.in       | Receptionist |
| sunil@luxstay.in       | Cashier      |
| mohan@luxstay.in       | Waiter       |
| lakshmi@luxstay.in     | Chef         |
| anita@luxstay.in       | Housekeeping |
| kavya@luxstay.in       | Accountant   |

---

## 4. Frontend Setup (Next.js 15)

```bash
npx create-next-app@latest frontend \
  --typescript --tailwind --eslint --app

cd frontend
npm install @shadcn/ui framer-motion axios recharts

# Copy the frontend pages from the provided artifact
npm run dev          # http://localhost:3000
```

### Environment (frontend/.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

---

## 5. API Documentation

### Authentication
All protected routes require: `Authorization: Bearer <access_token>`

```
POST   /api/v1/auth/login              { email, password }
POST   /api/v1/auth/refresh            { refreshToken }
POST   /api/v1/auth/logout             { refreshToken }
GET    /api/v1/auth/me
POST   /api/v1/auth/change-password    { currentPassword, newPassword }
```

### Dashboard
```
GET    /api/v1/dashboard/stats
GET    /api/v1/dashboard/revenue-chart?months=6
GET    /api/v1/dashboard/occupancy-trend?days=30
GET    /api/v1/dashboard/low-stock
```

### Rooms
```
GET    /api/v1/rooms?floor=1&status=available&page=1&limit=50
GET    /api/v1/rooms/types
GET    /api/v1/rooms/floor-plan
GET    /api/v1/rooms/availability?checkin=2025-06-05&checkout=2025-06-08
GET    /api/v1/rooms/:id
POST   /api/v1/rooms          { room_number, room_type_id, floor, current_rate }
PUT    /api/v1/rooms/:id
PATCH  /api/v1/rooms/:id/status  { status }
DELETE /api/v1/rooms/:id
```

### Bookings
```
GET    /api/v1/bookings?status=confirmed&from=2025-06-01&to=2025-06-30
GET    /api/v1/bookings/today
GET    /api/v1/bookings/:id
POST   /api/v1/bookings       { guest_id, room_id, checkin_date, checkout_date }
POST   /api/v1/bookings/:id/checkin
POST   /api/v1/bookings/:id/checkout
PATCH  /api/v1/bookings/:id/cancel
```

### Guests
```
GET    /api/v1/guests?search=amit&tier=vip
GET    /api/v1/guests/:id
POST   /api/v1/guests         { name, phone, email, nationality, id_type, id_number }
PUT    /api/v1/guests/:id
```

### Restaurant & KOT
```
GET    /api/v1/restaurant/tables
PATCH  /api/v1/restaurant/tables/:id    { status }
GET    /api/v1/restaurant/menu?available_only=1
POST   /api/v1/restaurant/menu          { category_id, name, price }
PUT    /api/v1/restaurant/menu/:id
DELETE /api/v1/restaurant/menu/:id

GET    /api/v1/kot?status=new
GET    /api/v1/kot/live
GET    /api/v1/kot/stats/today
POST   /api/v1/kot    { order_type, table_id, items: [{menu_item_id, quantity}] }
PATCH  /api/v1/kot/:id/status  { status: accepted|preparing|ready|served|cancelled }
```

### Inventory
```
GET    /api/v1/inventory?category=kitchen
GET    /api/v1/inventory/low-stock
GET    /api/v1/inventory/transactions
POST   /api/v1/inventory            { category_id, name, unit, min_qty }
PUT    /api/v1/inventory/:id
POST   /api/v1/inventory/:id/stock-in  { quantity, unit_cost, supplier_id }
GET    /api/v1/suppliers
POST   /api/v1/suppliers             { name, phone, email }
```

### Billing
```
GET    /api/v1/invoices?status=issued&from=2025-06-01
GET    /api/v1/invoices/:id
GET    /api/v1/invoices/:id/pdf        (streams PDF)
POST   /api/v1/invoices               { guest_id, invoice_type, items: [{description, unit_price}] }
POST   /api/v1/invoices/:id/payment   { amount, payment_mode }
GET    /api/v1/expenses
POST   /api/v1/expenses               { category_id, description, amount, expense_date, payment_mode }
```

### Staff
```
GET    /api/v1/staff?dept=Kitchen
GET    /api/v1/staff/:id
POST   /api/v1/staff   { department_id, name, phone, date_of_joining, role_name, email, password }
PUT    /api/v1/staff/:id
GET    /api/v1/attendance?date=2025-06-03
POST   /api/v1/attendance   { staff_id, date, status: present|absent|half_day }
```

### Reports
```
GET    /api/v1/reports/pnl?from=2025-01-01&to=2025-06-30
GET    /api/v1/reports/occupancy?from=&to=
GET    /api/v1/reports/revenue?from=&to=&group_by=day
GET    /api/v1/reports/food-sales?from=&to=
```

### WhatsApp
```
POST   /api/v1/whatsapp/send  { phone, message_type, guest_id, parameters: [] }
GET    /api/v1/whatsapp/logs
GET    /api/v1/whatsapp/webhook   (Meta verification)
POST   /api/v1/whatsapp/webhook   (Incoming events)

Message types: booking_confirm | checkin_confirm | checkout | invoice | payment_receipt
```

---

## 6. RBAC Permission Matrix

| Module       | Owner | Manager | Receptionist | Cashier | Waiter | Chef | Housekeeping | Accountant |
|-------------|-------|---------|-------------|---------|--------|------|-------------|-----------|
| Dashboard   | ✅    | ✅      | ✅          | ✅      | ❌     | ❌   | ❌          | ✅        |
| Rooms       | ✅    | ✅      | View/Edit   | ❌      | ❌     | ❌   | View/Edit   | ❌        |
| Bookings    | ✅    | ✅      | ✅          | View    | ❌     | ❌   | ❌          | View      |
| Guests      | ✅    | ✅      | ✅          | View    | ❌     | ❌   | ❌          | View      |
| Restaurant  | ✅    | ✅      | ❌          | ❌      | ✅     | View | ❌          | View      |
| Kitchen     | ✅    | ✅      | ❌          | ❌      | ✅     | ✅   | ❌          | ❌        |
| Inventory   | ✅    | ✅      | ❌          | ❌      | ❌     | View | ❌          | View      |
| Billing     | ✅    | ✅      | View/Create | ✅      | ❌     | ❌   | ❌          | ✅        |
| Accounting  | ✅    | ✅      | ❌          | View    | ❌     | ❌   | ❌          | ✅        |
| Staff       | ✅    | ✅      | ❌          | ❌      | ❌     | ❌   | ❌          | ❌        |
| Reports     | ✅    | ✅      | ❌          | View    | ❌     | ❌   | ❌          | ✅        |
| Settings    | ✅    | View    | ❌          | ❌      | ❌     | ❌   | ❌          | ❌        |

---

## 7. Production Deployment (PM2)

```bash
npm install -g pm2

# ecosystem.config.js
module.exports = {
  apps: [{
    name:      'luxstay-api',
    script:    'src/server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: { NODE_ENV: 'development' },
    env_production: { NODE_ENV: 'production' },
  }]
};

pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup
```

### Nginx reverse proxy
```nginx
server {
    listen 80;
    server_name api.luxstay.in;

    location / {
        proxy_pass         http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }

    location /uploads {
        alias /path/to/luxstay/backend/uploads;
        expires 30d;
    }
}
```

---

## 8. Database Backup (cron)

```bash
# /etc/cron.d/luxstay-backup
0 2 * * * root mysqldump -u luxstay_user -p'password' luxstay | gzip > /backups/luxstay_$(date +%Y%m%d).sql.gz
# Keep 30 days
0 3 * * * root find /backups -name 'luxstay_*.sql.gz' -mtime +30 -delete
```

---

## 9. Frontend Integration (API service layer)

```typescript
// services/api.ts
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  res => res,
  async err => {
    if (err.response?.status === 401) {
      const refresh = localStorage.getItem('refresh_token');
      if (refresh) {
        const { data } = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`, { refreshToken: refresh });
        localStorage.setItem('access_token',  data.data.accessToken);
        localStorage.setItem('refresh_token', data.data.refreshToken);
        err.config.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api.request(err.config);
      }
    }
    return Promise.reject(err);
  }
);

export default api;
```

---

## 10. Key Design Decisions

- **JWT with refresh rotation**: 15-min access tokens + 7-day rotating refresh tokens stored as SHA-256 hashes
- **Generated columns**: `nights` and `balance_due` are MySQL generated stored columns — always consistent
- **Soft deletes**: Rooms, menu items, staff use `is_active` flag — never hard deleted
- **Auto inventory deduction**: KOT status change to `preparing` triggers `menu_item_ingredients` deduction
- **Audit log**: Every mutating API call is logged with user, IP, module, and payload
- **Night audit cron**: Runs at midnight IST — aggregates daily revenue, generates housekeeping tasks for checkouts
- **PDF invoices**: Generated server-side via PDFKit, streamed directly to client
- **RBAC**: Two-layer — role-level permission matrix + per-route `authorize(module, action)` middleware
