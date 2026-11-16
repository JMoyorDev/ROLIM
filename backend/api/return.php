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
$hasBookingId = array_key_exists('booking_id', $data);
$hasQrId = array_key_exists('qr_id', $data);
if ($hasBookingId === $hasQrId) {
    json_response(['error' => 'Provide exactly one of booking_id or qr_id.'], 400);
}

$bookingId = null;
$qrId = null;
if ($hasBookingId) {
    $bookingId = filter_var(
        $data['booking_id'],
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );
    if ($bookingId === false) {
        json_response(['error' => 'booking_id must be a positive whole number.'], 400);
    }
} else {
    if (!is_string($data['qr_id']) || trim($data['qr_id']) === '' || strlen($data['qr_id']) > 32) {
        json_response(['error' => 'qr_id must be a non-empty string of at most 32 characters.'], 400);
    }
    $qrId = trim($data['qr_id']);
}

try {
    $pdo->beginTransaction();

    $unitId = null;
    $unitStatus = null;
    if ($bookingId !== null) {
        $findEquipment = $pdo->prepare('SELECT equipment_id FROM bookings WHERE id = :id');
        $findEquipment->execute(['id' => $bookingId]);
        $equipmentId = $findEquipment->fetchColumn();
        if ($equipmentId === false) {
            $pdo->rollBack();
            json_response(['error' => 'Booking not found.'], 404);
        }
    } else {
        $findUnit = $pdo->prepare(
            'SELECT id, equipment_id, status FROM equipment_units WHERE qr_id = :qr_id'
        );
        $findUnit->execute(['qr_id' => $qrId]);
        $unit = $findUnit->fetch();
        if ($unit) {
            $unitId = (int) $unit['id'];
            $unitStatus = $unit['status'];
            $equipmentId = (int) $unit['equipment_id'];
        } else {
            $findEquipment = $pdo->prepare('SELECT id FROM equipment WHERE qr_id = :qr_id');
            $findEquipment->execute(['qr_id' => $qrId]);
            $equipmentId = $findEquipment->fetchColumn();
            if ($equipmentId === false) {
                $pdo->rollBack();
                json_response(['error' => 'Equipment not found.'], 404);
            }
        }
    }

    $lockEquipment = $pdo->prepare(
        'SELECT id, total_qty, available_qty FROM equipment WHERE id = :id FOR UPDATE'
    );
    $lockEquipment->execute(['id' => $equipmentId]);
    $equipment = $lockEquipment->fetch();
    if (!$equipment) {
        $pdo->rollBack();
        json_response(['error' => 'Equipment not found.'], 404);
    }

    if ($bookingId !== null) {
        $findBooking = $pdo->prepare(
            'SELECT id, equipment_id, equipment_unit_id, status FROM bookings
             WHERE id = :booking_id AND equipment_id = :equipment_id FOR UPDATE'
        );
        $findBooking->execute([
            'booking_id' => $bookingId,
            'equipment_id' => $equipmentId,
        ]);
    } elseif ($unitId !== null) {
        $findBooking = $pdo->prepare(
            "SELECT id, equipment_id, equipment_unit_id, status FROM bookings
             WHERE equipment_unit_id = :unit_id AND status = 'Collected'
             ORDER BY collected_at, id LIMIT 1 FOR UPDATE"
        );
        $findBooking->execute(['unit_id' => $unitId]);
        $booking = $findBooking->fetch();
        if (!$booking && $unitStatus === 'Collected') {
            $findBooking = $pdo->prepare(
                "SELECT id, equipment_id, equipment_unit_id, status FROM bookings
                 WHERE equipment_id = :equipment_id AND equipment_unit_id IS NULL AND status = 'Collected'
                 ORDER BY collected_at, id LIMIT 1 FOR UPDATE"
            );
            $findBooking->execute(['equipment_id' => $equipmentId]);
        }
    } else {
        $findBooking = $pdo->prepare(
            "SELECT id, equipment_id, equipment_unit_id, status FROM bookings
             WHERE equipment_id = :equipment_id AND status = 'Collected'
             ORDER BY collected_at, id LIMIT 1 FOR UPDATE"
        );
        $findBooking->execute(['equipment_id' => $equipmentId]);
    }
    if (!isset($booking) || !$booking) {
        $booking = $findBooking->fetch();
    }
    if (!$booking) {
        if ($unitId !== null && $unitStatus === 'Booked') {
            $findPendingBooking = $pdo->prepare(
                "SELECT id FROM bookings
                 WHERE equipment_unit_id = :unit_id AND status = 'Booked'
                 ORDER BY booked_at, id LIMIT 1 FOR UPDATE"
            );
            $findPendingBooking->execute(['unit_id' => $unitId]);
            if ($findPendingBooking->fetchColumn() !== false) {
                $pdo->rollBack();
                json_response(['error' => 'This item has not been marked as collected yet.'], 409);
            }
        }
        $pdo->rollBack();
        json_response(['error' => 'No collected booking was found for this return.'], 409);
    }
    if ($booking['status'] === 'Booked') {
        $pdo->rollBack();
        json_response(['error' => 'This item has not been marked as collected yet.'], 409);
    }
    if ($booking['status'] !== 'Collected') {
        $pdo->rollBack();
        json_response(['error' => 'This booking has already been returned.'], 409);
    }
    if ((int) $equipment['available_qty'] >= (int) $equipment['total_qty']) {
        $pdo->rollBack();
        json_response(['error' => 'Equipment stock is already at its total quantity.'], 409);
    }

    $returnedUnitId = $booking['equipment_unit_id'] !== null
        ? (int) $booking['equipment_unit_id']
        : ($unitStatus === 'Collected' ? $unitId : null);
    if ($returnedUnitId !== null) {
        $updateUnit = $pdo->prepare(
            "UPDATE equipment_units SET status = 'Available'
             WHERE id = :id AND equipment_id = :equipment_id AND status = 'Collected'"
        );
        $updateUnit->execute([
            'id' => $returnedUnitId,
            'equipment_id' => $equipmentId,
        ]);
        if ($updateUnit->rowCount() !== 1) {
            throw new RuntimeException('Equipment unit status changed while processing return.');
        }
    }

    $updateBooking = $pdo->prepare(
        "UPDATE bookings SET status = 'Returned', returned_at = CURRENT_TIMESTAMP
         WHERE id = :id AND status = 'Collected'"
    );
    $updateBooking->execute(['id' => $booking['id']]);
    if ($updateBooking->rowCount() !== 1) {
        throw new RuntimeException('Booking status changed while processing return.');
    }

    $updateEquipment = $pdo->prepare(
        'UPDATE equipment SET available_qty = available_qty + 1
         WHERE id = :id AND available_qty < total_qty'
    );
    $updateEquipment->execute(['id' => $equipmentId]);
    if ($updateEquipment->rowCount() !== 1) {
        throw new RuntimeException('Equipment quantity changed while processing return.');
    }

    $availableQty = (int) $equipment['available_qty'] + 1;
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('ROLIM equipment return failed: ' . $exception->getMessage());
    json_response(['error' => 'Equipment return could not be completed.'], 500);
}

json_response([
    'message' => 'Equipment returned.',
    'booking_id' => (int) $booking['id'],
    'equipment_id' => (int) $equipmentId,
    'status' => 'Returned',
    'available_qty' => $availableQty,
]);
