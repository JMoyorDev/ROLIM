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

    $unitStatement = $pdo->prepare(
        "SELECT id, qr_id FROM equipment_units
         WHERE equipment_id = :equipment_id AND status = 'Available'
         ORDER BY id LIMIT 1 FOR UPDATE"
    );
    $unitStatement->execute(['equipment_id' => $equipmentId]);
    $unit = $unitStatement->fetch();
    if (!$unit) {
        $pdo->rollBack();
        json_response(['error' => 'No individual item is currently available.'], 409);
    }

    $updateUnit = $pdo->prepare(
        "UPDATE equipment_units SET status = 'Booked'
         WHERE id = :id AND status = 'Available'"
    );
    $updateUnit->execute(['id' => $unit['id']]);
    if ($updateUnit->rowCount() !== 1) {
        throw new RuntimeException('Equipment unit status changed while booking.');
    }

    $update = $pdo->prepare(
        'UPDATE equipment SET available_qty = available_qty - 1 WHERE id = :id'
    );
    $update->execute(['id' => $equipmentId]);

    $insert = $pdo->prepare(
        'INSERT INTO bookings (equipment_id, equipment_unit_id, user_id, student_name, student_id, department)
         VALUES (:equipment_id, :equipment_unit_id, :user_id, :student_name, :student_id, :department)'
    );
    $insert->execute([
        'equipment_id' => $equipmentId,
        'equipment_unit_id' => $unit['id'],
        'user_id' => $user['id'],
        'student_name' => $user['student_name'],
        'student_id' => $user['student_id'],
        'department' => $user['department'] ?? null,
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
        'department' => $user['department'] ?? null,
        'qr_id' => $unit['qr_id'],
        'status' => 'Booked',
        'available_qty' => $availableQty,
    ],
], 201);
