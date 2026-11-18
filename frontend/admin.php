<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/backend/bootstrap.php';

$user = $_SESSION['user'] ?? null;
$basePath = rolimBasePath();
header('Cache-Control: no-store');
if (!$user) {
    header('Location: ' . $basePath . '/frontend/index.html');
    exit;
}
if (($user['role'] ?? '') !== 'admin') {
    header('Location: ' . $basePath . '/frontend/equipment.html');
    exit;
}

header('Content-Type: text/html; charset=utf-8');
readfile(__DIR__ . '/admin.html');
