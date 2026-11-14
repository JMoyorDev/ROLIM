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

if ($email === '' || $password === '') {
    json_response(['error' => 'email and password are required.'], 400);
}

$statement = $pdo->prepare(
    'SELECT id, email, password_hash, role, student_name, student_id
     FROM users WHERE email = :email'
);
$statement->execute(['email' => $email]);
$account = $statement->fetch();
if (!$account || !password_verify($password, $account['password_hash'])) {
    json_response(['error' => 'Email or password is incorrect.'], 401);
}

session_regenerate_id(true);
$_SESSION['user'] = [
    'id' => (int) $account['id'],
    'email' => $account['email'],
    'role' => $account['role'],
    'student_name' => $account['student_name'],
    'student_id' => $account['student_id'],
];

json_response([
    'message' => 'Logged in.',
    'user' => $_SESSION['user'],
]);
