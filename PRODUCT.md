# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Robotics-lab students browse equipment and reserve individual items for their projects.
- Lab administrators manage inventory and verify when equipment is physically collected and returned.

## Product Purpose

ROLIM helps a robotics lab manage its equipment inventory and student bookings. It succeeds when students can find and reserve equipment, while administrators can maintain an accurate record of what is in the lab and what is currently checked out.

## Positioning

ROLIM connects online reservations to physical custody: each item has its own QR identity, and its stock count changes when an administrator records collection or return, not merely when a student books it.

## Operating Context

Students and administrators use the web application from the lab's local network. Administrators manage the inventory and confirm equipment handout and check-in; QR scanning supports item returns. Camera scanning requires HTTPS or localhost.

## Capabilities and Constraints

- Students sign in before browsing equipment and reserving one available physical unit per booking.
- Administrators manage equipment and categories, record collection and return, and track bookings.
- Booking, collection, and return are distinct states; in-lab stock reflects physical custody.
- The application uses PHP, Apache, and MySQL through XAMPP and is served same-origin with its API.
- Role checks distinguish student and administrator workflows. Session cookies and CSRF protection are used for state-changing API requests.

## Evidence on Hand

- `README.md` documents the current product, API, local deployment, and QR workflows.
- `frontend/index.html`, `frontend/equipment.html`, and `frontend/admin.html` contain the sign-in landing page, authenticated student register, and administrator interfaces.
- No testimonials, customer claims, or external outcome evidence are documented; do not invent them.

## Product Principles

- Make inventory counts reflect equipment's physical location and custody.
- Keep reservations distinct from collection and return.
- Track each physical item individually with its QR identity.
- Give students and administrators workflows suited to their separate roles.
