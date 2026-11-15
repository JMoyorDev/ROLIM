<?php
declare(strict_types=1);

function rolimBasePath(): string
{
    $scriptName = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '');
    $basePath = preg_replace('~/(?:backend/api|frontend)(?:/.*)?$~i', '', $scriptName);
    return $basePath === null ? '' : rtrim($basePath, '/');
}

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('ROLIMSESSID');
$basePath = rolimBasePath();
session_set_cookie_params([
    'lifetime' => 0,
    'path' => $basePath . '/',
    'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

$cookie = session_get_cookie_params();
$cookieOptions = [
    'expires' => 0,
    'path' => $cookie['path'],
    'domain' => $cookie['domain'],
    'secure' => $cookie['secure'],
    'httponly' => $cookie['httponly'],
    'samesite' => $cookie['samesite'],
];
setcookie(session_name(), session_id(), $cookieOptions);

$scriptName = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '');
if (preg_match('~/backend/api(?:/|$)~i', $scriptName)) {
    setcookie(session_name(), '', [
        'expires' => time() - 42000,
        'path' => $basePath . '/backend/api/',
        'domain' => $cookie['domain'],
        'secure' => $cookie['secure'],
        'httponly' => $cookie['httponly'],
        'samesite' => $cookie['samesite'],
    ]);
}
