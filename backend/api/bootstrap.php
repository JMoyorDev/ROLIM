<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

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

try {
    $pdo = require __DIR__ . '/../config/db.php';
} catch (PDOException $exception) {
    error_log('ROLIM database connection failed: ' . $exception->getMessage());
    json_response(['error' => 'Database connection failed.'], 500);
}
