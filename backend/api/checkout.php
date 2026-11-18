<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    json_response(['error' => 'Method not allowed.'], 405);
}
require_csrf_token();
require_role('admin');

$data = request_data();
$bookingId = filter_var(
    $data['booking_id'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);
if ($bookingId === false) {
    json_response(['error' => 'booking_id must be a positive whole number.'], 400);
}

try {
    $pdo->beginTransaction();

    $findEquipment = $pdo->prepare('SELECT equipment_id FROM bookings WHERE id = :id');
    $findEquipment->execute(['id' => $bookingId]);
    $equipmentId = $findEquipment->fetchColumn();
    if ($equipmentId === false) {
        $pdo->rollBack();
        json_response(['error' => 'Booking not found.'], 404);
    }

    $lockEquipment = $pdo->prepare(
        'SELECT id, available_qty FROM equipment WHERE id = :id FOR UPDATE'
    );
    $lockEquipment->execute(['id' => $equipmentId]);
    $equipment = $lockEquipment->fetch();
    if (!$equipment) {
        $pdo->rollBack();
        json_response(['error' => 'Equipment not found.'], 404);
    }

    $findBooking = $pdo->prepare(
        'SELECT id, equipment_unit_id, status FROM bookings
         WHERE id = :booking_id AND equipment_id = :equipment_id FOR UPDATE'
    );
    $findBooking->execute([
        'booking_id' => $bookingId,
        'equipment_id' => $equipmentId,
    ]);
    $booking = $findBooking->fetch();
    if (!$booking) {
        $pdo->rollBack();
        json_response(['error' => 'Booking not found.'], 404);
    }
    if ($booking['status'] !== 'Booked') {
        $pdo->rollBack();
        json_response(['error' => 'Only a booked item can be marked as collected.'], 409);
    }
    if ((int) $equipment['available_qty'] < 1) {
        $pdo->rollBack();
        json_response(['error' => 'No equipment is available in the lab to collect.'], 409);
    }

    if ($booking['equipment_unit_id'] !== null) {
        $updateUnit = $pdo->prepare(
            "UPDATE equipment_units SET status = 'Collected'
             WHERE id = :id AND equipment_id = :equipment_id AND status = 'Booked'"
        );
        $updateUnit->execute([
            'id' => $booking['equipment_unit_id'],
            'equipment_id' => $equipmentId,
        ]);
        if ($updateUnit->rowCount() !== 1) {
            throw new RuntimeException('Equipment unit status changed while recording collection.');
        }
    }

    $updateBooking = $pdo->prepare(
        "UPDATE bookings SET status = 'Collected', collected_at = CURRENT_TIMESTAMP
         WHERE id = :id AND status = 'Booked'"
    );
    $updateBooking->execute(['id' => $bookingId]);
    if ($updateBooking->rowCount() !== 1) {
        throw new RuntimeException('Booking status changed while recording collection.');
    }

    $updateEquipment = $pdo->prepare(
        'UPDATE equipment SET available_qty = available_qty - 1
         WHERE id = :id AND available_qty > 0'
    );
    $updateEquipment->execute(['id' => $equipmentId]);
    if ($updateEquipment->rowCount() !== 1) {
        throw new RuntimeException('Equipment quantity changed while recording collection.');
    }

    $availableQty = (int) $equipment['available_qty'] - 1;
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('ROLIM equipment checkout failed: ' . $exception->getMessage());
    json_response(['error' => 'Equipment collection could not be recorded.'], 500);
}

json_response([
    'message' => 'Equipment marked as collected.',
    'booking_id' => (int) $bookingId,
    'equipment_id' => (int) $equipmentId,
    'status' => 'Collected',
    'available_qty' => $availableQty,
]);
