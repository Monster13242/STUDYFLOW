<?php
/**
 * StudyFlow Database Configuration & Shared Helpers
 * Compatible with PHP 7.4 - 8.5 and works even if mbstring extension is disabled.
 */

declare(strict_types=1);

date_default_timezone_set('Africa/Cairo');

if (session_status() === PHP_SESSION_NONE) {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');

    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

// Detect whether running locally (XAMPP/Laragon/php -S) or on live web hosting
$hostName = $_SERVER['HTTP_HOST'] ?? ($_SERVER['SERVER_NAME'] ?? 'localhost');
$isLocal = in_array($hostName, ['localhost', '127.0.0.1', '::1', '[::1]'], true)
    || strpos($hostName, 'localhost:') === 0
    || strpos($hostName, '127.0.0.1:') === 0
    || strpos($hostName, '[::1]:') === 0
    || PHP_SAPI === 'cli';

if ($isLocal) {
    define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
    define('DB_PORT', getenv('DB_PORT') ?: '3306');
    define('DB_NAME', getenv('DB_NAME') ?: 'studyflow');
    define('DB_USER', getenv('DB_USER') ?: 'root');
    define('DB_PASS', getenv('DB_PASS') ?: '');
} else {
    // Replace these 4 values with your live hosting MySQL credentials before deploying
    define('DB_HOST', getenv('DB_HOST') ?: 'YOUR_LIVE_DB_HOST');
    define('DB_PORT', getenv('DB_PORT') ?: '3306');
    define('DB_NAME', getenv('DB_NAME') ?: 'YOUR_LIVE_DB_NAME');
    define('DB_USER', getenv('DB_USER') ?: 'YOUR_LIVE_DB_USER');
    define('DB_PASS', getenv('DB_PASS') ?: 'YOUR_LIVE_DB_PASS');
}

define('DB_CHARSET', 'utf8mb4');
define('IS_LOCAL_ENV', $isLocal);

/**
 * Returns UTF-8 string length safely without requiring mbstring.
 */
function strLength(string $value): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value, 'UTF-8');
    }
    if (function_exists('iconv_strlen')) {
        $len = @iconv_strlen($value, 'UTF-8');
        if ($len !== false) {
            return $len;
        }
    }
    return strlen($value);
}

/**
 * Returns a shared PDO instance connected to the StudyFlow database.
 */
function getDB(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    if (!extension_loaded('pdo_mysql')) {
        jsonResponse([
            'success' => false,
            'message' => 'PDO MySQL driver (pdo_mysql) is not enabled in PHP. Use XAMPP/Laragon or enable extension=pdo_mysql in php.ini.',
        ], 500);
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        DB_HOST,
        DB_PORT,
        DB_NAME,
        DB_CHARSET
    );

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    try {
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        return $pdo;
    } catch (PDOException $e) {
        $msg = IS_LOCAL_ENV
            ? 'Database connection failed: ' . $e->getMessage()
            : 'Database connection failed. Please check php/config.php settings.';
        jsonResponse([
            'success' => false,
            'message' => $msg,
        ], 500);
    }
}

/**
 * Ensures BLOB storage columns exist even if an older SQL schema was already imported.
 */
function ensureBlobColumns(PDO $pdo, string $table): void
{
    static $checked = [];
    if (!empty($checked[$table])) {
        return;
    }
    $checked[$table] = true;

    if ($table === 'USERS') {
        $cols = $pdo->query("SHOW COLUMNS FROM USERS LIKE 'AvatarData'")->fetchAll();
        if (empty($cols)) {
            $pdo->exec("ALTER TABLE USERS ADD COLUMN AvatarMime VARCHAR(100) NULL AFTER AvatarURL, ADD COLUMN AvatarData LONGBLOB NULL AFTER AvatarMime");
        }
    } elseif ($table === 'LECTURE_MATERIALS') {
        $cols = $pdo->query("SHOW COLUMNS FROM LECTURE_MATERIALS LIKE 'FileData'")->fetchAll();
        if (empty($cols)) {
            $pdo->exec("ALTER TABLE LECTURE_MATERIALS ADD COLUMN FileName VARCHAR(255) NULL AFTER FileURL, ADD COLUMN FileMime VARCHAR(100) NULL AFTER FileName, ADD COLUMN FileData LONGBLOB NULL AFTER FileType");
        }
    }
}

/**
 * Sends a JSON response and terminates execution.
 */
function jsonResponse(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Checks whether the incoming request expects JSON (AJAX / fetch).
 */
function wantsJson(): bool
{
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    $requestedWith = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';

    return strpos($accept, 'application/json') !== false
        || strpos($contentType, 'application/json') !== false
        || strtolower($requestedWith) === 'xmlhttprequest';
}

/**
 * Reads input data seamlessly from either JSON body or standard $_POST form data.
 */
function getRequestData(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (strpos($contentType, 'application/json') !== false) {
        $raw = file_get_contents('php://input');
        $decoded = json_decode($raw ?: '{}', true);
        return is_array($decoded) ? $decoded : [];
    }
    return $_POST;
}

/**
 * Ensures the user is logged in and returns their UserID.
 */
function requireAuth(): int
{
    if (empty($_SESSION['user_id'])) {
        if (wantsJson()) {
            jsonResponse(['success' => false, 'message' => 'Authentication required.'], 401);
        }
        header('Location: ../signin.html');
        exit;
    }
    return (int) $_SESSION['user_id'];
}

/**
 * Redirects to a relative page or sends JSON depending on request type.
 */
function respondOrRedirect(array $payload, string $redirectPath, int $statusCode = 200): void
{
    if (wantsJson()) {
        jsonResponse($payload, $statusCode);
    }
    header('Location: ' . $redirectPath);
    exit;
}
