<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    json_response(['error' => 'Method not allowed.'], 405);
}
require_csrf_token();

$data = request_data();
$email = isset($data['email']) && is_string($data['email'])
    ? strtolower(trim($data['email']))
    : '';
$password = isset($data['password']) && is_string($data['password'])
    ? $data['password']
    : '';
$studentName = isset($data['student_name']) && is_string($data['student_name'])
    ? trim($data['student_name'])
    : '';
$studentId = isset($data['student_id']) && (is_string($data['student_id']) || is_int($data['student_id']))
    ? trim((string) $data['student_id'])
    : '';
$department = isset($data['department']) && is_string($data['department'])
    ? trim($data['department'])
    : '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
    json_response(['error' => 'A valid email address is required.'], 400);
}
if (strlen($password) < 8 || strlen($password) > 72) {
    json_response(['error' => 'Password must be between 8 and 72 bytes.'], 400);
}
if ($studentName === '' || strlen($studentName) > 120) {
    json_response(['error' => 'student_name is required and must be at most 120 characters.'], 400);
}
if ($studentId === '' || strlen($studentId) > 64) {
    json_response(['error' => 'student_id is required and must be at most 64 characters.'], 400);
}
if ($department === '' || strlen($department) > 120) {
    json_response(['error' => 'department is required and must be at most 120 characters.'], 400);
}

try {
    $statement = $pdo->prepare(
        "INSERT INTO users (email, password_hash, role, student_name, student_id, department)
         VALUES (:email, :password_hash, 'student', :student_name, :student_id, :department)"
    );
    $statement->execute([
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'student_name' => $studentName,
        'student_id' => $studentId,
        'department' => $department,
    ]);
    $userId = (int) $pdo->lastInsertId();
} catch (PDOException $exception) {
    if ($exception->getCode() === '23000') {
        json_response(['error' => 'An account with that email or student ID already exists.'], 409);
    }
    error_log('ROLIM student registration failed: ' . $exception->getMessage());
    json_response(['error' => 'Account could not be created.'], 500);
}

session_regenerate_id(true);
$_SESSION['user'] = [
    'id' => $userId,
    'username' => null,
    'email' => $email,
    'role' => 'student',
    'full_name' => $studentName,
    'student_name' => $studentName,
    'student_id' => $studentId,
    'department' => $department,
];

json_response([
    'message' => 'Student account created.',
    'user' => $_SESSION['user'],
], 201);
