<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'GET') {
    $statement = $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
    json_response(['setup_available' => (int) $statement->fetchColumn() === 0]);
}

if ($method !== 'POST') {
    header('Allow: GET, POST');
    json_response(['error' => 'Method not allowed.'], 405);
}
require_csrf_token();

$data = request_data();
$fullName = isset($data['full_name']) && is_string($data['full_name'])
    ? trim($data['full_name'])
    : '';
$username = isset($data['username']) && is_string($data['username'])
    ? trim($data['username'])
    : '';
$email = isset($data['email']) && is_string($data['email'])
    ? strtolower(trim($data['email']))
    : '';
$password = isset($data['password']) && is_string($data['password'])
    ? $data['password']
    : '';

if ($fullName === '' || strlen($fullName) > 120) {
    json_response(['error' => 'full_name is required and must be at most 120 characters.'], 400);
}
if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/D', $username)) {
    json_response(['error' => 'username must be 3-50 letters, numbers, dots, underscores, or hyphens.'], 400);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
    json_response(['error' => 'A valid email address is required.'], 400);
}
if (strlen($password) < 12 || strlen($password) > 72) {
    json_response(['error' => 'Password must be between 12 and 72 bytes.'], 400);
}

$lockName = 'rolim_initial_admin_setup';
try {
    $lockStatement = $pdo->prepare('SELECT GET_LOCK(:lock_name, 5)');
    $lockStatement->execute(['lock_name' => $lockName]);
} catch (PDOException $exception) {
    error_log('ROLIM initial administrator setup lock failed: ' . $exception->getMessage());
    json_response(['error' => 'Initial setup could not be started.'], 500);
}
if ((int) $lockStatement->fetchColumn() !== 1) {
    json_response(['error' => 'Initial setup is busy. Please try again.'], 503);
}

$status = 500;
$response = ['error' => 'Initial administrator account could not be created.'];
try {
    $existingAdmin = $pdo->query(
        "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
    )->fetchColumn();

    if ($existingAdmin !== false) {
        $status = 409;
        $response = ['error' => 'Initial setup has already been completed.'];
    } else {
        $insert = $pdo->prepare(
            "INSERT INTO users (username, email, password_hash, role, full_name)
             VALUES (:username, :email, :password_hash, 'admin', :full_name)"
        );
        $insert->execute([
            'username' => $username,
            'email' => $email,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'full_name' => $fullName,
        ]);
        $status = 201;
        $response = ['message' => 'Administrator account created. Sign in to continue.'];
    }
} catch (PDOException $exception) {
    if ($exception->getCode() === '23000') {
        $status = 409;
        $response = ['error' => 'That username or email is already in use.'];
    } else {
        error_log('ROLIM initial administrator setup failed: ' . $exception->getMessage());
    }
} finally {
    try {
        $release = $pdo->prepare('SELECT RELEASE_LOCK(:lock_name)');
        $release->execute(['lock_name' => $lockName]);
        if ((int) $release->fetchColumn() !== 1) {
            error_log('ROLIM initial administrator setup lock could not be released.');
        }
    } catch (PDOException $exception) {
        error_log('ROLIM initial administrator setup lock release failed: ' . $exception->getMessage());
    }
}

json_response($response, $status);
