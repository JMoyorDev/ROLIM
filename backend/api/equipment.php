<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$categoryRows = $pdo->query('SELECT name, prefix FROM categories ORDER BY name')->fetchAll();
$categories = array_column($categoryRows, 'name');
$method = $_SERVER['REQUEST_METHOD'] ?? '';

if ($method === 'GET') {
    $category = $_GET['category'] ?? '';
    $search = $_GET['search'] ?? '';

    if (!is_string($category) || !is_string($search)) {
        json_response(['error' => 'category and search must be strings.'], 400);
    }
    if ($category !== '' && !in_array($category, $categories, true)) {
        json_response(['error' => 'Invalid equipment category.'], 400);
    }

    $counts = array_fill_keys($categories, 0);
    $countStatement = $pdo->query(
        'SELECT category, COALESCE(SUM(available_qty), 0) AS available_count
         FROM equipment
         GROUP BY category'
    );
    foreach ($countStatement->fetchAll() as $row) {
        $counts[$row['category']] = (int) $row['available_count'];
    }

    $conditions = [];
    $parameters = [];
    if ($category !== '') {
        $conditions[] = 'category = :category';
        $parameters['category'] = $category;
    }
    if (trim($search) !== '') {
        $conditions[] = '(name LIKE :search_name OR qr_id LIKE :search_qr_id)';
        $searchTerm = '%' . trim($search) . '%';
        $parameters['search_name'] = $searchTerm;
        $parameters['search_qr_id'] = $searchTerm;
    }

    $sql = 'SELECT id, qr_id, name, category, image_path, total_qty, available_qty, created_at
            FROM equipment';
    if ($conditions !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $conditions);
    }
    $sql .= ' ORDER BY category, name';

    $statement = $pdo->prepare($sql);
    $statement->execute($parameters);
    $equipment = $statement->fetchAll();
    $unitStatement = $pdo->query(
        'SELECT id, equipment_id, qr_id, status FROM equipment_units ORDER BY id'
    );
    $unitsByEquipment = [];
    foreach ($unitStatement->fetchAll() as $unit) {
        $equipmentId = (int) $unit['equipment_id'];
        $unitsByEquipment[$equipmentId][] = [
            'id' => (int) $unit['id'],
            'qr_id' => $unit['qr_id'],
            'status' => $unit['status'],
        ];
    }
    foreach ($equipment as &$item) {
        $item['id'] = (int) $item['id'];
        $item['total_qty'] = (int) $item['total_qty'];
        $item['available_qty'] = (int) $item['available_qty'];
        $item['units'] = $unitsByEquipment[$item['id']] ?? [];
        $item['bookable_qty'] = count(array_filter(
            $item['units'],
            static fn (array $unit): bool => $unit['status'] === 'Available'
        ));
    }
    unset($item);

    json_response([
        'categories' => $categoryRows,
        'category_counts' => $counts,
        'equipment' => $equipment,
    ]);
}

if ($method === 'POST') {
    require_csrf_token();
    require_role('admin');

    $data = request_data();
    $name = isset($data['name']) && is_string($data['name']) ? trim($data['name']) : '';
    $category = isset($data['category']) && is_string($data['category']) ? $data['category'] : '';
    $quantity = filter_var(
        $data['total_qty'] ?? null,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1, 'max_range' => 99999]]
    );

    if ($name === '' || strlen($name) > 150) {
        json_response(['error' => 'name is required and must be at most 150 characters.'], 400);
    }
    if (!in_array($category, $categories, true)) {
        json_response(['error' => 'A valid equipment category is required.'], 400);
    }
    if ($quantity === false) {
        json_response(['error' => 'total_qty must be a positive whole number no greater than 99999.'], 400);
    }
    $categoryStatement = $pdo->prepare('SELECT prefix FROM categories WHERE name = :category');
    $categoryStatement->execute(['category' => $category]);
    $categoryDetails = $categoryStatement->fetch();
    if (!$categoryDetails) {
        json_response(['error' => 'A valid equipment category is required.'], 400);
    }

    $imagePath = null;
    $destination = null;
    $imageTemporaryPath = null;
    $movedUpload = false;
    if (isset($_FILES['image'])) {
        $upload = $_FILES['image'];
        if (
            !is_array($upload)
            || !isset($upload['error'], $upload['tmp_name'], $upload['size'])
            || !is_int($upload['error'])
            || !is_string($upload['tmp_name'])
            || !is_int($upload['size'])
        ) {
            json_response(['error' => 'Invalid image upload.'], 400);
        }
        if ($upload['error'] === UPLOAD_ERR_NO_FILE) {
            $upload = null;
        } elseif ($upload['error'] !== UPLOAD_ERR_OK) {
            json_response(['error' => 'Image upload failed.'], 400);
        }

        if ($upload !== null) {
            if (!is_uploaded_file($upload['tmp_name'])) {
                json_response(['error' => 'Image upload is invalid.'], 400);
            }
            if ((int) $upload['size'] <= 0 || (int) $upload['size'] > 5 * 1024 * 1024) {
                json_response(['error' => 'Image must be larger than 0 bytes and no more than 5 MB.'], 400);
            }

            $fileInfo = new finfo(FILEINFO_MIME_TYPE);
            $mimeType = $fileInfo->file($upload['tmp_name']);
            $allowedTypes = [
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
            ];
            if (!isset($allowedTypes[$mimeType])) {
                json_response(['error' => 'Only JPEG, PNG, and WebP images are allowed.'], 400);
            }

            $uploadDirectory = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
            if (!is_dir($uploadDirectory) && !mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
                error_log('ROLIM upload directory could not be created: ' . $uploadDirectory);
                json_response(['error' => 'Image storage is unavailable.'], 500);
            }
            $filename = bin2hex(random_bytes(16)) . '.' . $allowedTypes[$mimeType];
            $destination = $uploadDirectory . DIRECTORY_SEPARATOR . $filename;
            $imagePath = 'uploads/' . $filename;
            $imageTemporaryPath = $upload['tmp_name'];
        }
    }

    try {
        $pdo->beginTransaction();

        $categoryLock = $pdo->prepare(
            'SELECT prefix FROM categories WHERE name = :category FOR UPDATE'
        );
        $categoryLock->execute(['category' => $category]);
        $categoryDetails = $categoryLock->fetch();
        if (!$categoryDetails) {
            $pdo->rollBack();
            json_response(['error' => 'This category was removed. Refresh and try again.'], 409);
        }
        $prefix = $categoryDetails['prefix'];
        $counterStatement = $pdo->prepare(
            'SELECT next_number FROM qr_counters WHERE category = :category FOR UPDATE'
        );
        $counterStatement->execute(['category' => $category]);
        $nextNumber = $counterStatement->fetchColumn();
        if ($nextNumber === false) {
            throw new RuntimeException('QR counter is missing for category ' . $category);
        }

        $qrId = $prefix . str_pad((string) $nextNumber, 4, '0', STR_PAD_LEFT);
        $updateCounter = $pdo->prepare(
            'UPDATE qr_counters SET next_number = next_number + :quantity WHERE category = :category'
        );
        $updateCounter->execute(['quantity' => $quantity, 'category' => $category]);

        if ($destination !== null) {
            if ($imageTemporaryPath === null || !move_uploaded_file($imageTemporaryPath, $destination)) {
                throw new RuntimeException('Uploaded image could not be stored.');
            }
            $movedUpload = true;
        }

        $insert = $pdo->prepare(
            'INSERT INTO equipment (qr_id, name, category, image_path, total_qty, available_qty)
             VALUES (:qr_id, :name, :category, :image_path, :total_qty, :available_qty)'
        );
        $insert->execute([
            'qr_id' => $qrId,
            'name' => $name,
            'category' => $category,
            'image_path' => $imagePath,
            'total_qty' => $quantity,
            'available_qty' => $quantity,
        ]);
        $equipmentId = (int) $pdo->lastInsertId();
        $insertUnit = $pdo->prepare(
            'INSERT INTO equipment_units (equipment_id, qr_id, status)
             VALUES (:equipment_id, :qr_id, \'Available\')'
        );
        $createdUnits = [];
        for ($unitNumber = 1; $unitNumber <= $quantity; $unitNumber++) {
            $unitQrId = $unitNumber === 1
                ? $qrId
                : $prefix . str_pad((string) ((int) $nextNumber + $unitNumber - 1), 4, '0', STR_PAD_LEFT);
            $insertUnit->execute([
                'equipment_id' => $equipmentId,
                'qr_id' => $unitQrId,
            ]);
            $createdUnits[] = [
                'id' => (int) $pdo->lastInsertId(),
                'qr_id' => $unitQrId,
                'status' => 'Available',
            ];
        }
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($movedUpload && $destination !== null && is_file($destination) && !unlink($destination)) {
            error_log('ROLIM could not remove an image after failed equipment creation: ' . $destination);
        }
        error_log('ROLIM equipment creation failed: ' . $exception->getMessage());
        json_response(['error' => 'Equipment could not be created.'], 500);
    }

    json_response([
        'message' => 'Equipment created.',
        'equipment' => [
            'id' => $equipmentId,
            'qr_id' => $qrId,
            'name' => $name,
            'category' => $category,
            'image_path' => $imagePath,
            'total_qty' => (int) $quantity,
            'available_qty' => (int) $quantity,
            'units' => $createdUnits,
        ],
    ], 201);
}

if ($method === 'DELETE') {
    require_csrf_token();
    require_role('admin');

    $data = request_data();
    $hasEquipmentId = array_key_exists('equipment_id', $data);
    $hasCategory = array_key_exists('category', $data);
    if ($hasEquipmentId === $hasCategory) {
        json_response(['error' => 'Provide exactly one of equipment_id or category.'], 400);
    }

    if ($hasEquipmentId) {
        $equipmentId = filter_var(
            $data['equipment_id'],
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );
        if ($equipmentId === false) {
            json_response(['error' => 'equipment_id must be a positive whole number.'], 400);
        }

        try {
            $pdo->beginTransaction();
            $equipmentStatement = $pdo->prepare(
                'SELECT id, image_path FROM equipment WHERE id = :id FOR UPDATE'
            );
            $equipmentStatement->execute(['id' => $equipmentId]);
            $equipment = $equipmentStatement->fetch();
            if (!$equipment) {
                $pdo->rollBack();
                json_response(['error' => 'Equipment not found.'], 404);
            }

            $bookingStatement = $pdo->prepare(
                "SELECT COUNT(*) FROM bookings
                 WHERE equipment_id = :equipment_id AND status <> 'Returned'"
            );
            $bookingStatement->execute(['equipment_id' => $equipmentId]);
            if ((int) $bookingStatement->fetchColumn() > 0) {
                $pdo->rollBack();
                json_response(['error' => 'Equipment with items not yet returned cannot be deleted.'], 409);
            }

            $deleteBookings = $pdo->prepare('DELETE FROM bookings WHERE equipment_id = :equipment_id');
            $deleteBookings->execute(['equipment_id' => $equipmentId]);
            $deleteUnits = $pdo->prepare('DELETE FROM equipment_units WHERE equipment_id = :equipment_id');
            $deleteUnits->execute(['equipment_id' => $equipmentId]);
            $deleteEquipment = $pdo->prepare('DELETE FROM equipment WHERE id = :id');
            $deleteEquipment->execute(['id' => $equipmentId]);
            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            error_log('ROLIM equipment deletion failed: ' . $exception->getMessage());
            json_response(['error' => 'Equipment could not be deleted.'], 500);
        }

        if (
            is_string($equipment['image_path'])
            && preg_match('~^uploads/[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$~i', $equipment['image_path'])
        ) {
            $imageFile = dirname(__DIR__) . DIRECTORY_SEPARATOR
                . str_replace('/', DIRECTORY_SEPARATOR, $equipment['image_path']);
            if (is_file($imageFile) && !unlink($imageFile)) {
                error_log('ROLIM could not remove deleted equipment image: ' . $imageFile);
            }
        }
        json_response(['message' => 'Equipment deleted.']);
    }

    if (!is_string($data['category']) || !in_array($data['category'], $categories, true)) {
        json_response(['error' => 'A valid equipment category is required.'], 400);
    }
    $category = $data['category'];

    try {
        $pdo->beginTransaction();
        $categoryLock = $pdo->prepare('SELECT name FROM categories WHERE name = :category FOR UPDATE');
        $categoryLock->execute(['category' => $category]);
        if ($categoryLock->fetchColumn() === false) {
            $pdo->rollBack();
            json_response(['error' => 'Category not found.'], 404);
        }

        $equipmentCount = $pdo->prepare('SELECT COUNT(*) FROM equipment WHERE category = :category');
        $equipmentCount->execute(['category' => $category]);
        if ((int) $equipmentCount->fetchColumn() > 0) {
            $pdo->rollBack();
            json_response(['error' => 'Delete or move all equipment in this category before deleting it.'], 409);
        }

        $deleteCounter = $pdo->prepare('DELETE FROM qr_counters WHERE category = :category');
        $deleteCounter->execute(['category' => $category]);
        $deleteCategory = $pdo->prepare('DELETE FROM categories WHERE name = :category');
        $deleteCategory->execute(['category' => $category]);
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('ROLIM category deletion failed: ' . $exception->getMessage());
        json_response(['error' => 'Category could not be deleted.'], 500);
    }

    json_response(['message' => 'Category deleted.']);
}

header('Allow: GET, POST, DELETE');
json_response(['error' => 'Method not allowed.'], 405);
