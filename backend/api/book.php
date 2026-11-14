<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    json_response(['error' => 'Method not allowed.'], 405);
}
require_csrf_token();
$user = require_role('student');

$data = request_data();
$equipmentId = filter_var(
    $data['equipment_id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($equipmentId === false) {
    json_response(['error' => 'equipment_id must be a positive whole number.'], 400);
}

try {
    $pdo->beginTransaction();

    $equipmentStatement = $pdo->prepare(
        'SELECT id, available_qty FROM equipment WHERE id = :id FOR UPDATE'
    );
    $equipmentStatement->execute(['id' => $equipmentId]);
    $equipment = $equipmentStatement->fetch();
    if (!$equipment) {
        $pdo->rollBack();
        json_response(['error' => 'Equipment not found.'], 404);
    }
    if ((int) $equipment['available_qty'] < 1) {
        $pdo->rollBack();
        json_response(['error' => 'No equipment is currently available.'], 409);
    }

    $update = $pdo->prepare(
        'UPDATE equipment SET available_qty = available_qty - 1 WHERE id = :id'
    );
    $update->execute(['id' => $equipmentId]);

    $insert = $pdo->prepare(
        'INSERT INTO bookings (equipment_id, user_id, student_name, student_id)
         VALUES (:equipment_id, :user_id, :student_name, :student_id)'
    );
    $insert->execute([
        'equipment_id' => $equipmentId,
        'user_id' => $user['id'],
        'student_name' => $user['student_name'],
        'student_id' => $user['student_id'],
    ]);
    $bookingId = (int) $pdo->lastInsertId();
    $availableQty = (int) $equipment['available_qty'] - 1;
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('ROLIM booking failed: ' . $exception->getMessage());
    json_response(['error' => 'Booking could not be completed.'], 500);
}

json_response([
    'message' => 'Equipment booked.',
    'booking' => [
        'id' => $bookingId,
        'equipment_id' => (int) $equipmentId,
        'student_name' => $user['student_name'],
        'student_id' => $user['student_id'],
        'status' => 'Booked',
        'available_qty' => $availableQty,
    ],
], 201);
