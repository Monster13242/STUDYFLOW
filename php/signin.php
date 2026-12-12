<?php
/**
 * User Sign In Endpoint (USERS table)
 * GET: Returns remembered email cookie if set
 * POST: Authenticates user and starts PHP session
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    jsonResponse([
        'success'          => true,
        'remembered_email' => $_COOKIE['studyflow_remember_email'] ?? '',
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$data = getRequestData();
$email = strtolower(trim((string) ($data['email'] ?? '')));
$password = (string) ($data['password'] ?? '');
$rememberMe = !empty($data['remember_me']);

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
    jsonResponse(['success' => false, 'message' => 'Valid email and password are required.'], 422);
}

$pdo = getDB();
$stmt = $pdo->prepare(
    'SELECT UserID, FullName, Email, PasswordHash, University, Faculty, AcademicYear, Major, Minor, AvatarURL
     FROM USERS
     WHERE Email = :email
     LIMIT 1'
);
$stmt->execute([':email' => $email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['PasswordHash'])) {
    jsonResponse(['success' => false, 'message' => 'Incorrect email or password.'], 401);
}

session_regenerate_id(true);
$_SESSION['user_id'] = (int) $user['UserID'];
$_SESSION['user_name'] = $user['FullName'];
$_SESSION['user_email'] = $user['Email'];

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['SERVER_PORT'] ?? '') === '443');

if ($rememberMe) {
    setcookie('studyflow_remember_email', $user['Email'], [
        'expires'  => time() + (30 * 24 * 60 * 60),
        'path'     => '/',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
} else {
    setcookie('studyflow_remember_email', '', [
        'expires'  => time() - 3600,
        'path'     => '/',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

unset($user['PasswordHash']);

respondOrRedirect([
    'success' => true,
    'message' => 'Signed in successfully.',
    'user'    => $user,
], '../index.html');
