# ROLIM — Robotics Lab Inventory Management System

**ROLIM** is a local-network web application built on **XAMPP (Apache, MySQL, PHP)** and **HTML5/Tailwind CSS/JavaScript** to streamline robotics lab equipment tracking, QR labeling, and student bookings.

## Key Features
* **Admin Panel:** Track available equipment counts by category (`Sensors`, `Microcontrollers`, `Actuators`, `Power`), filter inventory, and upload new hardware with photos.
* **Smart QR Code Generator:** Automatically assigns category-prefixed IDs (e.g., `SN0001` for Sensors, `MC0001` for Microcontrollers) and exports downloadable `.png` and `.jpg` QR labels.
* **Student Booking Portal:** Allows students to browse lab hardware, check live availability status, and book equipment online.
* **QR Return Scanner:** Built-in camera scanner for quick check-in and automatic stock updates.

## Team & Roles
* **John** — Project Lead, Backend API & MySQL Database (`feature/backend-db`)
* **Patricia** — Admin Dashboard & Student Booking UI (`feature/frontend-ui`)
* **Ezekiel** — QR Code Generator (PNG/JPG Export) & Scanner (`feature/qr-system`)
* **Gayleen** — Quality Assurance, LAN Testing & Documentation (`docs/qa-testing`)
