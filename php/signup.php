<?php
/**
 * User Registration Endpoint (USERS table)
 * Handles POST requests from signup.html
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$data = getRequestData();
$fullName = trim((string) ($data['full_name'] ?? ''));
$email = strtolower(trim((string) ($data['university_email'] ?? $data['email'] ?? '')));
$password = (string) ($data['password'] ?? '');
$confirmPassword = (string) ($data['confirm_password'] ?? '');

if ($fullName === '' || strLength($fullName) > 100) {
    jsonResponse(['success' => false, 'message' => 'Full name is required (max 100 chars).'], 422);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strLength($email) > 255) {
    jsonResponse(['success' => false, 'message' => 'Please enter a valid email address.'], 422);
}

if (strlen($password) < 8) {
    jsonResponse(['success' => false, 'message' => 'Password must be at least 8 characters.'], 422);
}

if ($password !== $confirmPassword) {
    jsonResponse(['success' => false, 'message' => 'Passwords do not match.'], 422);
}

$pdo = getDB();

$checkStmt = $pdo->prepare('SELECT UserID FROM USERS WHERE Email = :email LIMIT 1');
$checkStmt->execute([':email' => $email]);
if ($checkStmt->fetch()) {
    jsonResponse(['success' => false, 'message' => 'An account with this email already exists.'], 409);
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);

$insertStmt = $pdo->prepare(
    'INSERT INTO USERS (FullName, Email, PasswordHash) VALUES (:full_name, :email, :password_hash)'
);
$insertStmt->execute([
    ':full_name'     => $fullName,
    ':email'         => $email,
    ':password_hash' => $passwordHash,
]);

$userId = (int) $pdo->lastInsertId();

respondOrRedirect([
    'success' => true,
    'message' => 'Account created successfully.',
    'user_id' => $userId,
], '../signin.html', 201);
