<?php
/**
 * Database Binary File Streamer
 * Serves uploaded profile avatars and lecture materials directly from MySQL (no disk files).
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    exit('Authentication required');
}

$userId = (int) $_SESSION['user_id'];
$pdo = getDB();

$type = (string) ($_GET['type'] ?? '');
$id = (int) ($_GET['id'] ?? 0);
$forceDownload = !empty($_GET['download']);

if ($type === 'avatar') {
    ensureBlobColumns($pdo, 'USERS');
    $targetId = $id > 0 ? $id : $userId;

    if ($targetId !== $userId) {
        http_response_code(403);
        exit('Forbidden');
    }

    $stmt = $pdo->prepare('SELECT AvatarMime, AvatarData FROM USERS WHERE UserID = :uid LIMIT 1');
    $stmt->execute([':uid' => $targetId]);
    $row = $stmt->fetch();

    if (!$row || empty($row['AvatarData'])) {
        http_response_code(404);
        exit('Avatar not found');
    }

    $mime = $row['AvatarMime'] ?: 'image/png';
    $data = $row['AvatarData'];

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . strlen($data));
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    echo $data;
    exit;
}

if ($type === 'material' && $id > 0) {
    ensureBlobColumns($pdo, 'LECTURE_MATERIALS');

    $stmt = $pdo->prepare(
        'SELECT m.Title, m.FileName, m.FileMime, m.FileType, m.FileData
         FROM LECTURE_MATERIALS m
         INNER JOIN SUBJECTS s ON m.SubjectID = s.SubjectID
         WHERE m.MaterialID = :mid AND s.UserID = :uid
         LIMIT 1'
    );
    $stmt->execute([':mid' => $id, ':uid' => $userId]);
    $row = $stmt->fetch();

    if (!$row || empty($row['FileData'])) {
        http_response_code(404);
        exit('Material not found');
    }

    $ext = strtolower((string) ($row['FileType'] ?: 'pdf'));
    $mimeMap = [
        'pdf'  => 'application/pdf',
        'doc'  => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'ppt'  => 'application/vnd.ms-powerpoint',
        'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ];
    $mime = $row['FileMime'] ?: ($mimeMap[$ext] ?? 'application/octet-stream');
    $rawName = $row['FileName'] ?: ($row['Title'] . '.' . $ext);
    $safeName = preg_replace('/[^A-Za-z0-9._-]/', '_', $rawName) ?: ('material.' . $ext);
    $disposition = $forceDownload ? 'attachment' : 'inline';
    $data = $row['FileData'];

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . strlen($data));
    header('Content-Disposition: ' . $disposition . '; filename="' . $safeName . '"');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    echo $data;
    exit;
}

http_response_code(400);
exit('Invalid file request');
