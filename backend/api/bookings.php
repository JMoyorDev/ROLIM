<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    json_response(['error' => 'Method not allowed.'], 405);
}
require_role('admin');

$statement = $pdo->query(
    'SELECT b.id, b.student_name, b.student_id,
            COALESCE(b.department, u.department) AS department,
            b.status, b.booked_at, b.collected_at, b.returned_at,
            e.name AS equipment_name, e.category,
            COALESCE(eu.qr_id, e.qr_id) AS qr_id
     FROM bookings b
     INNER JOIN equipment e ON e.id = b.equipment_id
     LEFT JOIN equipment_units eu ON eu.id = b.equipment_unit_id
     LEFT JOIN users u ON u.id = b.user_id
     ORDER BY b.booked_at DESC, b.id DESC'
);
$bookings = $statement->fetchAll();
foreach ($bookings as &$booking) {
    $booking['id'] = (int) $booking['id'];
}
unset($booking);

json_response(['bookings' => $bookings]);
