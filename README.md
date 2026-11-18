# ROLIM — Robotics Lab Inventory Management System

**ROLIM** is a local-network web application built on **XAMPP (Apache, MySQL, PHP)** and **HTML5, locally hosted CSS, and JavaScript** to streamline robotics lab equipment tracking, QR labeling, and student bookings.

## Key Features
* **Admin Panel:** Work from a checkout register that prioritizes handoffs, filter by booking state, track physical stock by category (`Sensors`, `Microcontrollers`, `Actuators`, `Power`), and manage equipment and empty categories.
* **Smart QR Code Generator:** Assigns a distinct category-prefixed QR ID to each physical item and exports downloadable `.png` and `.jpg` QR labels.
* **Student Equipment Register:** After signing in, students can search by item, category, ID, or location, compare units ready to book with units physically in the lab, sort by availability, and book equipment online.
* **Default Images:** Bundled equipment photos appear when a matching item or category has no uploaded photo; uploaded photos take precedence. Sign-in, student registration, and initial administrator setup use a softly blurred robotics background.
* **QR Return Scanner:** Built-in camera scanner for quick check-in and automatic stock updates.
* **Booking Tracker:** Shows administrators borrower identity, department, individual item, and booking status.

## Backend API
This version tracks stock as equipment models plus individually QR-labeled physical units. For an existing installation, also run [`backend/database/migrations/20261115_item_tracking_and_departments.sql`](backend/database/migrations/20261115_item_tracking_and_departments.sql) once after the authentication and admin-account migrations. It adds student department fields and unique QR records for existing physical units. Run [`backend/database/migrations/20261116_manage_categories.sql`](backend/database/migrations/20261116_manage_categories.sql) after the other migrations to enable category management.
Import [`backend/database/rolim_schema.sql`](backend/database/rolim_schema.sql) into MySQL through phpMyAdmin or the MySQL CLI. The schema creates `rolim_db`, its tables (including `users`, categories, and per-item `equipment_units`), QR counters, and four sample equipment records. For an existing installation created from the previous schema, run [`backend/database/migrations/20261115_authentication.sql`](backend/database/migrations/20261115_authentication.sql), [`backend/database/migrations/20261115_admin_account_fields.sql`](backend/database/migrations/20261115_admin_account_fields.sql), [`backend/database/migrations/20261115_item_tracking_and_departments.sql`](backend/database/migrations/20261115_item_tracking_and_departments.sql), [`backend/database/migrations/20261116_manage_categories.sql`](backend/database/migrations/20261116_manage_categories.sql), and [`backend/database/migrations/20261116_checkout_tracking.sql`](backend/database/migrations/20261116_checkout_tracking.sql) in that order, each once. The checkout migration treats existing active bookings as not yet collected; confirm their physical status in the admin tracker. Do not run these migrations on a fresh database created from the updated schema.

The PDO connection in [`backend/config/db.php`](backend/config/db.php) defaults to XAMPP's local MySQL (`root` with an empty password). Override it with the `ROLIM_DB_HOST`, `ROLIM_DB_NAME`, `ROLIM_DB_USER`, and `ROLIM_DB_PASSWORD` environment variables when needed. Apache/PHP must be able to write to `backend/uploads/` for photo uploads.

All endpoints return JSON and use `http://localhost/rolim/backend/api/` as their base path. Admin and student accounts are separate roles in the same `users` table. Students can register through the frontend or `POST register.php`; registration always creates a student. The one-time `setup.html` page creates the first admin account through `POST setup.php`; the endpoint disables setup after an admin is created.

`POST login.php` and `POST register.php` accept JSON and set a server-side PHP session in an `HttpOnly`, `SameSite=Lax` cookie scoped to the application root so both frontend pages and API requests share the session. Students can sign in with their student ID or email; lab managers can sign in with their username or email. The first administrator chooses a username, email, and password during setup; ROLIM does not seed default credentials. Use the same origin for the frontend and API, serve the site over HTTPS on shared networks, and do not store credentials or session IDs in local storage. Browsers send the session cookie automatically for same-origin requests. First call `GET session.php`; it returns `{ "authenticated": true|false, "user": ..., "csrf_token": "..." }`. Include that token in the `X-CSRF-Token` header on every state-changing request, including POST and DELETE operations for login, registration, admin setup, booking, equipment creation/deletion, category deletion, returns, and logout. The frontend API module handles the session cookie and CSRF header. Login and registration return safe user fields (`id`, `username`, `email`, `role`, `full_name`, `student_name`, `student_id`, `department`). Student passwords must be 8–72 bytes; the first admin password must be 12–72 bytes. Example student registration:

```json
{
  "email": "student@example.edu",
  "password": "a-strong-password",
  "student_name": "Alex Student",
  "student_id": "S123456",
  "department": "Mechatronics"
}
```

The role checks are enforced by the API: students can book equipment, while admins can add or delete equipment and categories and process returns. Equipment cannot be deleted while any item is booked or collected; once all bookings are returned, the equipment and its booking history can be deleted. Categories must be empty before deletion. `GET equipment.php` remains public. Unauthenticated protected requests return `401`; an authenticated user with the wrong role receives `403`.

Authentication endpoints and request formats:

* `POST register.php` — `email`, `password`, `student_name`, `student_id`, and `department`; creates a student account and signs it in.
* `GET setup.php` — returns whether initial admin setup is still available.
* `POST setup.php` — `full_name`, `username`, `email`, and `password`; creates the first admin only.
* `POST login.php` — `identifier` (student ID or email for students; username or email for lab managers) and `password`; signs in either role.
* `GET session.php` — no request body; returns the current session user or `authenticated: false`.
* `POST logout.php` — no request body; clears the session.

The frontend does not advertise a placeholder support email. Contact the lab administrator directly for help until a public support address is provided.

For JSON requests, send `Content-Type: application/json`; for state-changing requests, also send `X-CSRF-Token` using the value from `session.php`. For example:

```json
{ "email": "student@example.edu", "password": "a-strong-password" }
```

The existing equipment and booking endpoints are:

* `GET equipment.php?category=Sensors&search=ultrasonic` returns equipment models with their individual units and unique QR IDs, plus the active categories and available-unit totals by category.
* `POST equipment.php` accepts `name`, `category`, and positive integer `total_qty` (maximum 99,999) as form fields or JSON. An optional multipart file field named `image` accepts JPEG, PNG, or WebP up to 5 MB. Each physical unit in new equipment receives its own QR ID.
* `DELETE equipment.php` accepts either `equipment_id` or `category` as JSON. Equipment with items not yet returned and categories that still contain equipment are protected from deletion. Deleting equipment also deletes its returned booking history.
* `POST book.php` requires a student session and accepts `equipment_id`; the student's name, ID, and department are taken from the signed-in account. A successful booking reserves an individual item but does not reduce the in-lab stock count.
* `POST checkout.php` requires an admin session and accepts `booking_id`; use it when the student physically takes the reserved item from the lab. It changes the booking to `Collected` and decreases in-lab stock by one.
* `POST return.php` requires an admin session and accepts exactly one of `qr_id` (to return the collected booking for that individual item) or `booking_id`. It only accepts collected items, marks the booking returned, and increases in-lab stock by one.

Current API behavior: `equipment.php` returns per-item QR records in each equipment model's `units` array, plus `bookable_qty` (not already reserved) and `available_qty` (physically in the lab). `book.php` assigns one physical unit per request; bookings progress from `Booked` to `Collected` to `Returned`. `bookings.php` (admin-only) returns student name, student ID, department, equipment, QR ID, booking status, and lifecycle timestamps. Only collection and return alter in-lab stock; reservations prevent duplicate bookings without changing that stock count. Student registration requires `department` in addition to the name and student ID. Equipment quantity is limited to 99,999 per model.

## Team & Roles
* **John** — Project Lead, Backend API & MySQL Database (`feature/backend-db`)
* **Patricia** — Admin Dashboard & Student Booking UI (`feature/frontend-ui`)
* **Ezekiel** — QR Code Generator (PNG/JPG Export) & Scanner (`feature/qr-system`)
* **Gayleen** — Quality Assurance, LAN Testing & Documentation (`docs/qa-testing`)

## QR labels and returns

The admin page loads the QRCode.js and html5-qrcode browser libraries and connects them to the modules in `frontend/js/`. Use **Generate / download QR** for a manual label or **Item QR** on an inventory row to prefill the equipment. Labels encode the equipment `qr_id` (for example, `SN0001`), not the internal database row ID; PNG and JPG downloads are supported. Category IDs include `OT` for equipment in the `Other` category.

The admin page loads the QRCode.js and html5-qrcode browser libraries and connects them to the modules in `frontend/js/`. The QR generator presents each physical unit with its unique QR ID. Use **Generate / download QR** for a manual label or **Item QR** on an inventory row to prefill an item. PNG and JPG downloads are supported.

Use **Scan Return QR** to start the camera. A scanned label posts its unique `qr_id` to `backend/api/return.php`, which returns that specific item and updates available stock. Closing the scanner stops the camera. Camera access requires HTTPS or `localhost`; use HTTPS when scanning from another device on the lab network.
