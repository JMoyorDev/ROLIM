<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    json_response(['error' => 'Method not allowed.'], 405);
}
require_csrf_token();

$data = request_data();
$identifier = isset($data['identifier']) && is_string($data['identifier'])
    ? trim($data['identifier'])
    : (isset($data['email']) && is_string($data['email']) ? trim($data['email']) : '');
$identifier = strtolower($identifier);
$password = isset($data['password']) && is_string($data['password'])
    ? $data['password']
    : '';

if ($identifier === '' || strlen($identifier) > 254 || $password === '') {
    json_response(['error' => 'A student ID, username, or email and password are required.'], 400);
}

$statement = $pdo->prepare(
    'SELECT id, username, email, password_hash, role, full_name, student_name, student_id, department
     FROM users
     WHERE email = :email_identifier OR username = :username_identifier OR student_id = :student_id_identifier
     LIMIT 1'
);
$statement->execute([
    'email_identifier' => $identifier,
    'username_identifier' => $identifier,
    'student_id_identifier' => $identifier,
]);
$account = $statement->fetch();
if (!$account || !password_verify($password, $account['password_hash'])) {
    json_response(['error' => 'Student ID, username, email, or password is incorrect.'], 401);
}

session_regenerate_id(true);
$_SESSION['user'] = [
    'id' => (int) $account['id'],
    'username' => $account['username'],
    'email' => $account['email'],
    'role' => $account['role'],
    'full_name' => $account['full_name'] ?? $account['student_name'],
    'student_name' => $account['student_name'],
    'student_id' => $account['student_id'],
    'department' => $account['department'],
];

json_response([
    'message' => 'Logged in.',
    'user' => $_SESSION['user'],
]);
