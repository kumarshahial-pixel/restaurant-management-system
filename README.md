# CHILLI EXPRESS – Advanced Restaurant Management & Online Table Booking System

**CHILLI EXPRESS** is a full-stack MERN (MongoDB, Express.js, React, Node.js) commercial restaurant management, online food ordering, and smart table reservation platform.

- **Restaurant Location:** Daniyawan, Patna, Bihar, India
- **Restaurant Manager:** Anish Kumar (`+91 7033353738` | `anish.kumar@example.com`)
- **Developed By:** Rohit kumar

---

## Key Features

### 1. Customer Website & Ordering
- **Live Today's Menu:** Displays only the currently published Daily Menu grouped by Breakfast, Lunch, Snacks, and Dinner with real-time Socket.IO updates.
- **Full Food Catalog:** Search, Dietary Filters (Veg / Non-Veg / Vegan), Category Filter, and Price Slider.
- **Customizations & Instructions:** Portion sizes, spice/dip add-ons, and special cooking instructions.
- **Cart & Checkout:** Coupon validation (`CHILLI20`, `WELCOME100`, `FESTIVAL15`), Loyalty Points redemption, GST & delivery charge calculation.
- **Payments:** Razorpay Online Payment (with strict backend HMAC-SHA256 signature verification, failure recording, and retry) + Cash on Delivery (COD).
- **PDF Invoices & Live Order Tracking:** Real-time status updates (`Placed` → `Confirmed` → `Preparing` → `Ready` → `Completed`) and downloadable PDF tax invoices.
- **Loyalty & Rewards:** Silver, Gold, and Platinum membership tiers, referral bonus codes, wishlist, ratings & reviews.
- **Extras:** Dark/Light mode, English/Hindi language toggle, QR Table Ordering (`?table=T-101`), and an interactive Customer Support Chatbot.

### 2. Daily Menu Management (Core Feature)
- Create, edit, delete, and schedule daily menus (including Special Festival Menus and auto-activation timestamps).
- Prominent **PUBLISH TODAY'S MENU** button for Admin & Manager: archives the previous active menu, publishes the selected menu immediately, emits a real-time Socket.IO event, and notifies customers.
- Customers never see draft, scheduled, or archived menus.

### 3. Advanced Table Reservation System
- Three visual dining spaces: **Indoor Dining** (2, 4, 6 & 8-seater), **Outdoor Dining** (Open-Air & Garden Seating), and **Private Cabin** (Couple, Family & Group Cabins).
- Flexible durations: 30 Mins, 1 Hour, 1.5 Hours, 2 Hours, 3 Hours, or Custom Duration.
- **Zero Double-Booking Engine:** Prevents overlapping reservations on the same table, validates restaurant opening/closing hours, and auto-calculates end times.
- Generates unique Booking IDs, QR codes, confirmation emails, and supports special occasion packages + pre-ordering food.

### 4. Role-Based Dashboards
- **Admin Dashboard (`/admin`):** Full analytics with Recharts revenue charts, Food & Category CRUD, Daily Menu Publishing, Reservations, Tables & QR Generator, Orders, Payments & Refunds, Coupons, Staff & Manager Permission Control, Reviews, and Settings/Timings.
- **Manager Panel (`/manager`):** Dedicated portal for **Anish Kumar** (`Welcome, Anish Kumar! | Role: Restaurant Manager`) with Admin-controlled permissions and strict guardrails (cannot delete Admin, change owner, modify critical security settings, or access payment secrets).
- **Staff Panel (`/staff`):** Assigned floor tasks, guest arrival check-ins (`Seated` / `Completed`), and real-time table occupancy & cleaning status.
- **Kitchen Display System (`/kitchen`):** Real-time incoming order tickets with customizations, cooking notes, and `Preparing` → `Ready` → `Completed` controls.

---

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS v4, React Router v7, Axios, Framer Motion, Recharts, Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, JWT, bcryptjs, Socket.IO, Helmet, Express Rate Limit
- **Integrations:** Razorpay, Cloudinary (with local `/uploads` fallback), Nodemailer, QRCode, PDFKit

---

## Folder Structure

```text
Restaurant Management/
├── backend/
│   ├── config/db.js
│   ├── middleware/
│   ├── models/          # 17 Mongoose schemas (User, Manager, Staff, Food, DailyMenu, Table, Reservation, Order, Payment, etc.)
│   ├── routes/          # auth, foods, daily-menus, reservations, orders, coupons, reviews, admin
│   ├── seed/seedData.js
│   ├── utils/           # upload, emailService, invoiceGenerator
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/axios.js
│   │   ├── components/  # Logo, Navbar, Footer, FoodCard, DailyMenuManager, ChatbotWidget
│   │   ├── context/     # AuthContext, CartContext, SocketContext
│   │   └── pages/       # 18 pages (Customer + Admin + Manager + Staff + Kitchen)
│   ├── .env.example
│   └── vite.config.js
└── README.md
```

---

## Installation & Setup

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Update .env with your MongoDB URI, JWT_SECRET, and optional Razorpay/Cloudinary/SMTP keys
npm run seed
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Environment Variables

### `backend/.env`
| Variable | Description |
| --- | --- |
| `PORT` | Backend port (default `5000`) |
| `MONGO_URI` | MongoDB connection string (`mongodb://127.0.0.1:27017/chilli_express`) |
| `JWT_SECRET` | Secret key for signing JWT tokens |
| `RAZORPAY_KEY_ID` | Razorpay Test/Live Key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay Test/Live Secret Key |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary cloud name |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Optional Nodemailer SMTP credentials |

---

## Admin, Manager & Role Setup (Seeded Accounts)

Run `npm run seed` inside `backend/` to create the initial database records (default password is read from `SEED_USER_PASSWORD` env var or `Chilli@2026` during local development — change immediately in production):

| Role | Email | Notes |
| --- | --- | --- |
| **Admin (Owner)** | `admin@chilliexpress.in` | Full platform access (`Rohit kumar`) |
| **Manager** | `anish@chilliexpress.in` | `Anish Kumar` (`+91 7033353738`), permissions controlled by Admin |
| **Staff** | `staff@chilliexpress.in` | Floor service & table cleaning |
| **Kitchen** | `kitchen@chilliexpress.in` | Live Kitchen Display System |
| **Customer** | `customer@chilliexpress.in` | Gold member sample account |

---

## API Documentation (Summary)

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/wishlist/:foodId`
- **Food & Categories:** `GET /api/foods`, `POST /api/foods`, `PUT /api/foods/:id`, `PATCH /api/foods/:id/stock`, `GET /api/foods/categories`
- **Daily & Weekly Menus:** `GET /api/daily-menus/today` (Public published only), `GET /api/daily-menus`, `POST /api/daily-menus`, `POST /api/daily-menus/:id/publish`, `GET /api/daily-menus/weekly`
- **Reservations & Tables:** `GET /api/reservations/available`, `POST /api/reservations`, `GET /api/reservations/my`, `PATCH /api/reservations/:id/status`, `GET /api/reservations/tables`
- **Orders & Razorpay:** `POST /api/orders`, `POST /api/orders/verify-payment`, `GET /api/orders/my`, `GET /api/orders/:id/invoice`, `PATCH /api/orders/:id/status`
- **Admin & Analytics:** `GET /api/admin/analytics`, `GET /api/admin/manager`, `PUT /api/admin/manager/:id`, `GET /api/admin/payments`, `POST /api/admin/payments/:id/refund`, `GET /api/admin/settings`, `PUT /api/admin/settings`

---

## Screenshots

Actual screenshots captured from the running application:
- ![Homepage](screenshots/homepage.png)
- ![Featured Dishes](screenshots/featured-dishes.png)
- ![Table Booking](screenshots/table-booking.png)
- ![Today's Live Menu](screenshots/todays-menu.png)

---

## Future Improvements
- Native mobile app (React Native) with push notifications
- Automated inventory & supplier stock forecasting
- Split-bill & group table ordering via QR
