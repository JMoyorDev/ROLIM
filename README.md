# ROLIM — Robotics Lab Inventory Management System

**ROLIM** is a local-network web application built on **XAMPP (Apache, MySQL, PHP)** and **HTML5/Tailwind CSS/JavaScript** to streamline robotics lab equipment tracking, QR labeling, and student bookings.

## Key Features
* **Admin Panel:** Track available equipment counts by category (`Sensors`, `Microcontrollers`, `Actuators`, `Power`), filter inventory, and upload new hardware with photos.
* **Smart QR Code Generator:** Automatically assigns category-prefixed IDs (e.g., `SN0001` for Sensors, `MC0001` for Microcontrollers) and exports downloadable `.png` and `.jpg` QR labels.
* **Student Booking Portal:** Allows students to browse lab hardware, check live availability status, and book equipment online.
* **QR Return Scanner:** Built-in camera scanner for quick check-in and automatic stock updates.

## Backend API
Import [`backend/database/rolim_schema.sql`](backend/database/rolim_schema.sql) into MySQL through phpMyAdmin or the MySQL CLI. The schema creates `rolim_db`, its tables, QR counters, and four sample equipment records.

The PDO connection in [`backend/config/db.php`](backend/config/db.php) defaults to XAMPP's local MySQL (`root` with an empty password). Override it with the `ROLIM_DB_HOST`, `ROLIM_DB_NAME`, `ROLIM_DB_USER`, and `ROLIM_DB_PASSWORD` environment variables when needed. Apache/PHP must be able to write to `backend/uploads/` for photo uploads.

All endpoints return JSON and use `http://localhost/rolim/backend/api/` as their base path:

* `GET equipment.php?category=Sensors&search=ultrasonic` returns a filtered `equipment` list and `category_counts` containing available-unit totals for every category.
* `POST equipment.php` accepts `name`, `category`, and positive integer `total_qty` as form fields or JSON. An optional multipart file field named `image` accepts JPEG, PNG, or WebP up to 5 MB. New equipment starts fully available; QR IDs are allocated sequentially per category.
* `POST book.php` accepts JSON or form fields `equipment_id`, `student_name`, and `student_id`. A successful booking reduces available stock by one.
* `POST return.php` accepts exactly one of `qr_id` (to return the oldest active booking for that equipment) or `booking_id`. A successful return marks the booking returned and increases available stock by one.

## Team & Roles
* **John** — Project Lead, Backend API & MySQL Database (`feature/backend-db`)
* **Patricia** — Admin Dashboard & Student Booking UI (`feature/frontend-ui`)
* **Ezekiel** — QR Code Generator (PNG/JPG Export) & Scanner (`feature/qr-system`)
* **Gayleen** — Quality Assurance, LAN Testing & Documentation (`docs/qa-testing`)
