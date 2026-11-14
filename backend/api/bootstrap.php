<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('ROLIMSESSID');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/') . '/',
    'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();
if (!isset($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function request_data(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($contentType, 'application/json') === false) {
        return $_POST;
    }

    try {
        $body = file_get_contents('php://input');
        if ($body === false) {
            json_response(['error' => 'Request body could not be read.'], 400);
        }
        $data = json_decode($body, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        json_response(['error' => 'Request body must contain valid JSON.'], 400);
    }

    if (!$data instanceof stdClass) {
        json_response(['error' => 'Request body must be a JSON object.'], 400);
    }

    return get_object_vars($data);
}

function current_user(): ?array
{
    $user = $_SESSION['user'] ?? null;
    return is_array($user) ? $user : null;
}

function require_role(string $role): array
{
    $user = current_user();
    if ($user === null) {
        json_response(['error' => 'Authentication required.'], 401);
    }
    if (($user['role'] ?? null) !== $role) {
        json_response(['error' => 'You do not have permission to perform this action.'], 403);
    }

    return $user;
}

function require_csrf_token(): void
{
    $providedToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (
        !is_string($providedToken)
        || !isset($_SESSION['csrf_token'])
        || !hash_equals($_SESSION['csrf_token'], $providedToken)
    ) {
        json_response(['error' => 'A valid X-CSRF-Token header is required.'], 403);
    }
}

try {
    $pdo = require __DIR__ . '/../config/db.php';
} catch (PDOException $exception) {
    error_log('ROLIM database connection failed: ' . $exception->getMessage());
    json_response(['error' => 'Database connection failed.'], 500);
}
