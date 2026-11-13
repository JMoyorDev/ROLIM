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
