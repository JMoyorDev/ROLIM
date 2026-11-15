# ROLIM — Robotics Lab Inventory Management System

**ROLIM** is a local-network web application built on **XAMPP (Apache, MySQL, PHP)** and **HTML5/Tailwind CSS/JavaScript** to streamline robotics lab equipment tracking, QR labeling, and student bookings.

## Key Features
* **Admin Panel:** Track available equipment counts by category (`Sensors`, `Microcontrollers`, `Actuators`, `Power`), filter inventory, and upload new hardware with photos.
* **Smart QR Code Generator:** Automatically assigns category-prefixed IDs (e.g., `SN0001` for Sensors, `MC0001` for Microcontrollers) and exports downloadable `.png` and `.jpg` QR labels.
* **Student Booking Portal:** Allows students to browse lab hardware, check live availability status, and book equipment online.
* **QR Return Scanner:** Built-in camera scanner for quick check-in and automatic stock updates.

## Backend API
Import [`backend/database/rolim_schema.sql`](backend/database/rolim_schema.sql) into MySQL through phpMyAdmin or the MySQL CLI. The schema creates `rolim_db`, its tables (including `users`), QR counters, and four sample equipment records. For an existing installation created from the previous schema, run [`backend/database/migrations/20261115_authentication.sql`](backend/database/migrations/20261115_authentication.sql) followed by [`backend/database/migrations/20261115_admin_account_fields.sql`](backend/database/migrations/20261115_admin_account_fields.sql), each once. Do not run these migrations on a fresh database created from the updated schema.

The PDO connection in [`backend/config/db.php`](backend/config/db.php) defaults to XAMPP's local MySQL (`root` with an empty password). Override it with the `ROLIM_DB_HOST`, `ROLIM_DB_NAME`, `ROLIM_DB_USER`, and `ROLIM_DB_PASSWORD` environment variables when needed. Apache/PHP must be able to write to `backend/uploads/` for photo uploads.

All endpoints return JSON and use `http://localhost/rolim/backend/api/` as their base path. Admin and student accounts are separate roles in the same `users` table. Students can register through the frontend or `POST register.php`; registration always creates a student. The one-time `setup.html` page creates the first admin account through `POST setup.php`; the endpoint disables setup after an admin is created.

`POST login.php` and `POST register.php` accept JSON and set a server-side PHP session in an `HttpOnly`, `SameSite=Lax` cookie scoped to the application root so both frontend pages and API requests share the session. Sign-in accepts either username or email plus password. Use the same origin for the frontend and API, serve the site over HTTPS on shared networks, and do not store credentials or session IDs in local storage. Browsers send the session cookie automatically for same-origin requests. First call `GET session.php`; it returns `{ "authenticated": true|false, "user": ..., "csrf_token": "..." }`. Include that token in the `X-CSRF-Token` header on every POST, including login, registration, admin setup, booking, equipment creation, return, and logout. The frontend API module handles the session cookie and CSRF header. Login and registration return safe user fields (`id`, `username`, `email`, `role`, `full_name`, `student_name`, `student_id`). Student passwords must be 8–72 bytes; the first admin password must be 12–72 bytes. Example student registration:

```json
{
  "email": "student@example.edu",
  "password": "a-strong-password",
  "student_name": "Alex Student",
  "student_id": "S123456"
}
```

The role checks are enforced by the API: students can book equipment, while admins can add equipment and process returns. `GET equipment.php` remains public. Unauthenticated protected requests return `401`; an authenticated user with the wrong role receives `403`.

Authentication endpoints and request formats:

* `POST register.php` — `email`, `password`, `student_name`, and `student_id`; creates a student account and signs it in.
* `GET setup.php` — returns whether initial admin setup is still available.
* `POST setup.php` — `full_name`, `username`, `email`, and `password`; creates the first admin only.
* `POST login.php` — `identifier` (username or email) and `password`; signs in either role.
* `GET session.php` — no request body; returns the current session user or `authenticated: false`.
* `POST logout.php` — no request body; clears the session.

For JSON requests, send `Content-Type: application/json`; for state-changing requests, also send `X-CSRF-Token` using the value from `session.php`. For example:

```json
{ "email": "student@example.edu", "password": "a-strong-password" }
```

The existing equipment and booking endpoints are:

* `GET equipment.php?category=Sensors&search=ultrasonic` returns a filtered `equipment` list and `category_counts` containing available-unit totals for every category.
* `POST equipment.php` accepts `name`, `category`, and positive integer `total_qty` as form fields or JSON. An optional multipart file field named `image` accepts JPEG, PNG, or WebP up to 5 MB. New equipment starts fully available; QR IDs are allocated sequentially per category.
* `POST book.php` requires a student session and accepts `equipment_id`; the student's name and ID are taken from the signed-in account. A successful booking reduces available stock by one.
* `POST return.php` requires an admin session and accepts exactly one of `qr_id` (to return the oldest active booking for that equipment) or `booking_id`. A successful return marks the booking returned and increases available stock by one.

## Team & Roles
* **John** — Project Lead, Backend API & MySQL Database (`feature/backend-db`)
* **Patricia** — Admin Dashboard & Student Booking UI (`feature/frontend-ui`)
* **Ezekiel** — QR Code Generator (PNG/JPG Export) & Scanner (`feature/qr-system`)
* **Gayleen** — Quality Assurance, LAN Testing & Documentation (`docs/qa-testing`)

## QR module integration

The QR generator and return scanner are standalone browser scripts in `frontend/js/`. The admin page should load the QRCode.js and html5-qrcode CDN scripts before these files, then provide a generator trigger and scanner container:

```html
<button type="button" data-open-qr-generator>Generate QR label</button>
<section>
  <h2>Scan equipment return</h2>
  <div id="qr-scanner"></div>
</section>

<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script>
<script src="js/qr-generator.js"></script>
<script src="js/qr-scanner.js"></script>
<script>
  const qrGenerator = ROLIMQRGenerator.init({ items: inventoryItems });
  const qrScanner = ROLIMQRScanner.init({
    endpoint: '../backend/api/return.php',
    onReturned: function (result, qrId) {
      // Refresh the existing inventory view here.
    }
  });
</script>
```

`inventoryItems` should be the admin page's current item array, with each item containing an ID (`id` or `qr_id`), a name (`name` or `equipment_name`), and optionally a category (`category` or `category_name`). The generator also supports manually entering a name and ID; the QR payload is the equipment ID, such as `SN0001`, `MC0001`, or `AC0001`.

The scanner sends a URL-encoded `qr_id` field to the return endpoint and expects a JSON response (for example, `{"success":true,"message":"Return recorded."}`). The endpoint should reject unknown IDs and update inventory stock only once per valid return. Camera access requires HTTPS or `localhost`; use HTTPS when scanning from another device on the lab network.
