<?php
/**
 * Student Profile Endpoint (profile.html)
 * GET: Fetch profile details & statistics
 * POST: Update profile fields and/or store Avatar image inside MySQL (no disk storage)
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$userId = requireAuth();
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $userStmt = $pdo->prepare(
        'SELECT UserID, FullName, Email, University, Faculty, AcademicYear, Major, Minor, AvatarURL, CreatedAt
         FROM USERS
         WHERE UserID = :user_id
         LIMIT 1'
    );
    $userStmt->execute([':user_id' => $userId]);
    $user = $userStmt->fetch();

    if (!$user) {
        jsonResponse(['success' => false, 'message' => 'User not found.'], 404);
    }

    if (!empty($user['AvatarURL']) && strpos((string) $user['AvatarURL'], 'php/file.php') === false) {
        $legacyPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, (string) $user['AvatarURL']);
        if (!is_file($legacyPath)) {
            $user['AvatarURL'] = null;
        }
    }

    $subStmt = $pdo->prepare('SELECT COUNT(*) FROM SUBJECTS WHERE UserID = :user_id');
    $subStmt->execute([':user_id' => $userId]);
    $subjectsCount = (int) $subStmt->fetchColumn();

    $taskStmt = $pdo->prepare(
        "SELECT
            COUNT(*) AS total_tasks,
            SUM(CASE WHEN Status = 'Completed' THEN 1 ELSE 0 END) AS completed_tasks
         FROM TASKS
         WHERE UserID = :user_id"
    );
    $taskStmt->execute([':user_id' => $userId]);
    $taskStats = $taskStmt->fetch();

    $totalTasks = (int) ($taskStats['total_tasks'] ?? 0);
    $completedTasks = (int) ($taskStats['completed_tasks'] ?? 0);
    $completionRate = $totalTasks > 0 ? (int) round(($completedTasks / $totalTasks) * 100) : 0;

    jsonResponse([
        'success' => true,
        'user'    => $user,
        'stats'   => [
            'subjects_count'  => $subjectsCount,
            'tasks_count'     => $totalTasks,
            'completion_rate' => $completionRate,
        ],
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (empty($_POST) && empty($_FILES) && ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0)) > 0 && strpos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') !== false) {
        jsonResponse(['success' => false, 'message' => 'Uploaded file exceeds PHP server post_max_size limit.'], 413);
    }

    $avatarData = null;
    $avatarMime = null;
    $avatarUrl = null;

    if (!empty($_FILES['avatar']) && ($_FILES['avatar']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $file = $_FILES['avatar'];
        if ($file['error'] !== UPLOAD_ERR_OK) {
            jsonResponse(['success' => false, 'message' => 'Avatar upload failed (code ' . $file['error'] . ').'], 400);
        }
        if ($file['size'] > 2 * 1024 * 1024) {
            jsonResponse(['success' => false, 'message' => 'Avatar must be 2 MB or smaller.'], 422);
        }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $mimeMap = [
            'jpg'  => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png'  => 'image/png',
            'webp' => 'image/webp',
            'gif'  => 'image/gif',
        ];
        if (!isset($mimeMap[$ext])) {
            jsonResponse(['success' => false, 'message' => 'Invalid avatar image format.'], 422);
        }

        $rawBytes = file_get_contents($file['tmp_name']);
        if ($rawBytes === false) {
            jsonResponse(['success' => false, 'message' => 'Failed to read uploaded avatar.'], 500);
        }

        ensureBlobColumns($pdo, 'USERS');
        $avatarData = $rawBytes;
        $avatarMime = $mimeMap[$ext];
        $avatarUrl = 'php/file.php?type=avatar&id=' . $userId . '&v=' . time();
    }

    $data = getRequestData();
    $action = (string) ($data['action'] ?? 'update_profile');

    if ($action === 'upload_avatar' && $avatarData !== null) {
        try {
            $stmt = $pdo->prepare(
                'UPDATE USERS SET AvatarURL = :avatar_url, AvatarMime = :avatar_mime, AvatarData = :avatar_data WHERE UserID = :user_id'
            );
            $stmt->bindValue(':avatar_url', $avatarUrl, PDO::PARAM_STR);
            $stmt->bindValue(':avatar_mime', $avatarMime, PDO::PARAM_STR);
            $stmt->bindValue(':avatar_data', $avatarData, PDO::PARAM_LOB);
            $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
            $stmt->execute();
        } catch (PDOException $e) {
            $msg = IS_LOCAL_ENV
                ? 'Could not store avatar in MySQL: ' . $e->getMessage()
                : 'Avatar image is too large for database storage.';
            jsonResponse(['success' => false, 'message' => $msg], 500);
        }

        respondOrRedirect([
            'success'    => true,
            'message'    => 'Avatar updated successfully.',
            'avatar_url' => $avatarUrl,
        ], '../profile.html');
    }

    $fullName = trim((string) ($data['full_name'] ?? ''));
    $email = strtolower(trim((string) ($data['email'] ?? '')));
    $university = trim((string) ($data['university'] ?? ''));
    $faculty = trim((string) ($data['faculty'] ?? ''));
    $academicYearRaw = trim((string) ($data['academic_year'] ?? ''));
    $major = trim((string) ($data['major'] ?? ''));
    $minor = trim((string) ($data['minor'] ?? ''));

    if ($fullName === '' || strLength($fullName) > 100) {
        jsonResponse(['success' => false, 'message' => 'Full name is required (max 100 chars).'], 422);
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strLength($email) > 255) {
        jsonResponse(['success' => false, 'message' => 'Valid email address is required.'], 422);
    }

    $academicYear = null;
    if ($academicYearRaw !== '') {
        $academicYear = (int) $academicYearRaw;
        if ($academicYear < 1 || $academicYear > 7) {
            jsonResponse(['success' => false, 'message' => 'Academic year must be between 1 and 7.'], 422);
        }
    }

    $emailCheck = $pdo->prepare(
        'SELECT UserID FROM USERS WHERE Email = :email AND UserID <> :user_id LIMIT 1'
    );
    $emailCheck->execute([':email' => $email, ':user_id' => $userId]);
    if ($emailCheck->fetch()) {
        jsonResponse(['success' => false, 'message' => 'This email is already used by another account.'], 409);
    }

    $updateStmt = $pdo->prepare(
        'UPDATE USERS
         SET FullName = :full_name,
             Email = :email,
             University = :university,
             Faculty = :faculty,
             AcademicYear = :academic_year,
             Major = :major,
             Minor = :minor
         WHERE UserID = :user_id'
    );
    $updateStmt->execute([
        ':full_name'     => $fullName,
        ':email'         => $email,
        ':university'    => $university !== '' ? $university : null,
        ':faculty'       => $faculty !== '' ? $faculty : null,
        ':academic_year' => $academicYear,
        ':major'         => $major !== '' ? $major : null,
        ':minor'         => $minor !== '' ? $minor : null,
        ':user_id'       => $userId,
    ]);

    $_SESSION['user_name'] = $fullName;
    $_SESSION['user_email'] = $email;

    respondOrRedirect([
        'success' => true,
        'message' => 'Profile updated successfully.',
    ], '../profile.html');
}

jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
