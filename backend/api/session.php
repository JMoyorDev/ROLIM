<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    json_response(['error' => 'Method not allowed.'], 405);
}

$user = current_user();
json_response([
    'authenticated' => $user !== null,
    'user' => $user,
    'csrf_token' => $_SESSION['csrf_token'],
]);
