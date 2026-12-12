<?php
/**
 * Lecture Materials Endpoint (LECTURE_MATERIALS table)
 * GET: List user's lecture materials sorted alphabetically by SubjectName, Title
 * POST: upload | delete material stored directly in MySQL (no disk files)
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$userId = requireAuth();
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT
            m.MaterialID,
            m.SubjectID,
            s.SubjectName,
            m.Title,
            m.FileURL,
            m.FileSize,
            m.FileType,
            m.UploadedAt
         FROM LECTURE_MATERIALS m
         INNER JOIN SUBJECTS s ON m.SubjectID = s.SubjectID
         WHERE s.UserID = :user_id
         ORDER BY s.SubjectName ASC, m.Title ASC'
    );
    $stmt->execute([':user_id' => $userId]);

    jsonResponse(['success' => true, 'materials' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (empty($_POST) && empty($_FILES) && ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0)) > 0 && strpos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') !== false) {
        jsonResponse(['success' => false, 'message' => 'Uploaded file exceeds PHP server post_max_size limit.'], 413);
    }

    $data = getRequestData();
    $action = (string) ($data['action'] ?? 'upload');

    if ($action === 'delete') {
        $materialId = (int) ($data['material_id'] ?? 0);
        if ($materialId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid MaterialID.'], 422);
        }

        $delStmt = $pdo->prepare(
            'DELETE m FROM LECTURE_MATERIALS m
             INNER JOIN SUBJECTS s ON m.SubjectID = s.SubjectID
             WHERE m.MaterialID = :material_id AND s.UserID = :user_id'
        );
        $delStmt->execute([':material_id' => $materialId, ':user_id' => $userId]);

        if ($delStmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'message' => 'Material not found.'], 404);
        }

        respondOrRedirect(['success' => true, 'message' => 'Material deleted.'], '../subjects.html');
    }

    $subjectId = (int) ($data['subject_id'] ?? 0);
    $title = trim((string) ($data['title'] ?? ''));

    if ($subjectId <= 0 || $title === '' || strLength($title) > 200) {
        jsonResponse(['success' => false, 'message' => 'Valid SubjectID and Title are required.'], 422);
    }

    $subStmt = $pdo->prepare('SELECT SubjectID FROM SUBJECTS WHERE SubjectID = :sid AND UserID = :uid LIMIT 1');
    $subStmt->execute([':sid' => $subjectId, ':uid' => $userId]);
    if (!$subStmt->fetch()) {
        jsonResponse(['success' => false, 'message' => 'Subject not found for this user.'], 403);
    }

    if (empty($_FILES['material_file']) || ($_FILES['material_file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonResponse(['success' => false, 'message' => 'Please select a valid file to upload.'], 422);
    }

    $file = $_FILES['material_file'];
    if ($file['size'] > 10 * 1024 * 1024) {
        jsonResponse(['success' => false, 'message' => 'File must be 10 MB or smaller.'], 422);
    }

    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $mimeMap = [
        'pdf'  => 'application/pdf',
        'doc'  => 'application/msword',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'ppt'  => 'application/vnd.ms-powerpoint',
        'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ];
    if (!isset($mimeMap[$ext])) {
        jsonResponse(['success' => false, 'message' => 'Allowed formats: pdf, ppt, pptx, doc, docx.'], 422);
    }

    $rawBytes = file_get_contents($file['tmp_name']);
    if ($rawBytes === false) {
        jsonResponse(['success' => false, 'message' => 'Failed to read uploaded file.'], 500);
    }

    ensureBlobColumns($pdo, 'LECTURE_MATERIALS');

    try {
        $insertStmt = $pdo->prepare(
            'INSERT INTO LECTURE_MATERIALS (SubjectID, Title, FileURL, FileName, FileMime, FileSize, FileType, FileData)
             VALUES (:subject_id, :title, :file_url, :file_name, :file_mime, :file_size, :file_type, :file_data)'
        );
        $insertStmt->bindValue(':subject_id', $subjectId, PDO::PARAM_INT);
        $insertStmt->bindValue(':title', $title, PDO::PARAM_STR);
        $insertStmt->bindValue(':file_url', '', PDO::PARAM_STR);
        $insertStmt->bindValue(':file_name', basename($file['name']), PDO::PARAM_STR);
        $insertStmt->bindValue(':file_mime', $mimeMap[$ext], PDO::PARAM_STR);
        $insertStmt->bindValue(':file_size', (int) $file['size'], PDO::PARAM_INT);
        $insertStmt->bindValue(':file_type', $ext, PDO::PARAM_STR);
        $insertStmt->bindValue(':file_data', $rawBytes, PDO::PARAM_LOB);
        $insertStmt->execute();

        $materialId = (int) $pdo->lastInsertId();
        $fileUrl = 'php/file.php?type=material&id=' . $materialId;

        $urlStmt = $pdo->prepare('UPDATE LECTURE_MATERIALS SET FileURL = :file_url WHERE MaterialID = :mid');
        $urlStmt->execute([':file_url' => $fileUrl, ':mid' => $materialId]);
    } catch (PDOException $e) {
        $msg = IS_LOCAL_ENV
            ? 'Could not store file in MySQL (check max_allowed_packet): ' . $e->getMessage()
            : 'File is too large for database storage.';
        jsonResponse(['success' => false, 'message' => $msg], 500);
    }

    respondOrRedirect([
        'success'     => true,
        'message'     => 'Material uploaded successfully.',
        'material_id' => $materialId,
        'file_url'    => $fileUrl,
    ], '../subjects.html', 201);
}

jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
