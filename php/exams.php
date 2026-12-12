<?php
/**
 * Exams CRUD Endpoint (EXAMS table)
 * GET: List user exams linked with SUBJECTS
 * POST: create | delete exam for the logged-in user
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$userId = requireAuth();
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->prepare(
        "SELECT
            e.ExamID,
            e.SubjectID,
            COALESCE(s.SubjectName, 'General') AS SubjectName,
            e.ExamName,
            e.ExamDate,
            e.ExamHour,
            DATEDIFF(e.ExamDate, CURDATE()) AS DaysLeft
         FROM EXAMS e
         LEFT JOIN SUBJECTS s ON e.SubjectID = s.SubjectID
         WHERE e.UserID = :user_id
         ORDER BY e.ExamDate ASC, e.ExamHour ASC"
    );
    $stmt->execute([':user_id' => $userId]);

    jsonResponse(['success' => true, 'exams' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = getRequestData();
    $action = (string) ($data['action'] ?? 'create');

    if ($action === 'delete') {
        $examId = (int) ($data['exam_id'] ?? 0);
        if ($examId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid ExamID.'], 422);
        }

        $stmt = $pdo->prepare('DELETE FROM EXAMS WHERE ExamID = :exam_id AND UserID = :user_id');
        $stmt->execute([':exam_id' => $examId, ':user_id' => $userId]);

        respondOrRedirect(['success' => true, 'message' => 'Exam deleted.'], '../index.html');
    }

    $subjectIdRaw = trim((string) ($data['subject_id'] ?? ''));
    $examName = trim((string) ($data['exam_name'] ?? ''));
    $examDate = trim((string) ($data['exam_date'] ?? ''));
    $examHour = trim((string) ($data['exam_hour'] ?? ''));

    if ($examName === '' || strLength($examName) > 150) {
        jsonResponse(['success' => false, 'message' => 'Exam name is required (max 150 chars).'], 422);
    }

    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $examDate)) {
        jsonResponse(['success' => false, 'message' => 'Valid exam date (YYYY-MM-DD) is required.'], 422);
    }

    if (!preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $examHour)) {
        jsonResponse(['success' => false, 'message' => 'Valid exam time (HH:MM) is required.'], 422);
    }
    if (strlen($examHour) === 5) {
        $examHour .= ':00';
    }

    $subjectId = null;
    if ($subjectIdRaw !== '' && ctype_digit($subjectIdRaw)) {
        $candidateId = (int) $subjectIdRaw;
        $subCheck = $pdo->prepare('SELECT SubjectID FROM SUBJECTS WHERE SubjectID = :sid AND UserID = :uid LIMIT 1');
        $subCheck->execute([':sid' => $candidateId, ':uid' => $userId]);
        if ($subCheck->fetch()) {
            $subjectId = $candidateId;
        }
    }

    $stmt = $pdo->prepare(
        'INSERT INTO EXAMS (UserID, SubjectID, ExamName, ExamDate, ExamHour)
         VALUES (:user_id, :subject_id, :exam_name, :exam_date, :exam_hour)'
    );
    $stmt->execute([
        ':user_id'    => $userId,
        ':subject_id' => $subjectId,
        ':exam_name'  => $examName,
        ':exam_date'  => $examDate,
        ':exam_hour'  => $examHour,
    ]);

    respondOrRedirect([
        'success' => true,
        'message' => 'Exam added.',
        'exam_id' => (int) $pdo->lastInsertId(),
    ], '../index.html', 201);
}

jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
