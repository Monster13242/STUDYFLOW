<?php
/**
 * Subjects CRUD Endpoint (SUBJECTS table)
 * GET: List subjects with aggregated task counts & completion % (supports ?q= search)
 * POST: create | update | delete subject for the logged-in user
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$userId = requireAuth();
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $search = trim((string) ($_GET['q'] ?? ''));

    $sql = "SELECT
                s.SubjectID,
                s.SubjectName,
                s.InstructorName,
                s.CreditHours,
                s.SectionType,
                s.CreatedAt,
                COUNT(t.TaskID) AS TotalTasks,
                COALESCE(SUM(CASE WHEN t.Status = 'Completed' THEN 1 ELSE 0 END), 0) AS CompletedTasks
            FROM SUBJECTS s
            LEFT JOIN TASKS t ON s.SubjectID = t.SubjectID AND t.UserID = s.UserID
            WHERE s.UserID = :user_id";

    $params = [':user_id' => $userId];

    if ($search !== '') {
        $sql .= ' AND (s.SubjectName LIKE :search_sub OR s.InstructorName LIKE :search_instr)';
        $like = '%' . $search . '%';
        $params[':search_sub'] = $like;
        $params[':search_instr'] = $like;
    }

    $sql .= ' GROUP BY s.SubjectID ORDER BY s.SubjectName ASC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    foreach ($rows as &$row) {
        $total = (int) $row['TotalTasks'];
        $completed = (int) $row['CompletedTasks'];
        $row['TotalTasks'] = $total;
        $row['CompletedTasks'] = $completed;
        $row['CompletionRate'] = $total > 0 ? (int) round(($completed / $total) * 100) : 0;
    }
    unset($row);

    jsonResponse(['success' => true, 'subjects' => $rows]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = getRequestData();
    $action = (string) ($data['action'] ?? 'create');

    if ($action === 'delete') {
        $subjectId = (int) ($data['subject_id'] ?? 0);
        if ($subjectId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid SubjectID.'], 422);
        }

        $stmt = $pdo->prepare('DELETE FROM SUBJECTS WHERE SubjectID = :subject_id AND UserID = :user_id');
        $stmt->execute([':subject_id' => $subjectId, ':user_id' => $userId]);

        respondOrRedirect(['success' => true, 'message' => 'Subject deleted.'], '../subjects.html');
    }

    $subjectName = trim((string) ($data['subject_name'] ?? ''));
    $instructorName = trim((string) ($data['instructor_name'] ?? ''));
    $creditHours = (int) ($data['credit_hours'] ?? 3);
    $sectionType = (string) ($data['section_type'] ?? 'Theoretical');

    if ($subjectName === '' || strLength($subjectName) > 100) {
        jsonResponse(['success' => false, 'message' => 'Subject name is required (max 100 chars).'], 422);
    }

    if ($creditHours < 1 || $creditHours > 12) {
        jsonResponse(['success' => false, 'message' => 'Credit hours must be between 1 and 12.'], 422);
    }

    if (!in_array($sectionType, ['Theoretical', 'Practical'], true)) {
        $sectionType = 'Theoretical';
    }

    if ($action === 'update') {
        $subjectId = (int) ($data['subject_id'] ?? 0);
        if ($subjectId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid SubjectID.'], 422);
        }

        $stmt = $pdo->prepare(
            'UPDATE SUBJECTS
             SET SubjectName = :subject_name,
                 InstructorName = :instructor_name,
                 CreditHours = :credit_hours,
                 SectionType = :section_type
             WHERE SubjectID = :subject_id AND UserID = :user_id'
        );
        $stmt->execute([
            ':subject_name'    => $subjectName,
            ':instructor_name' => $instructorName !== '' ? $instructorName : null,
            ':credit_hours'    => $creditHours,
            ':section_type'    => $sectionType,
            ':subject_id'      => $subjectId,
            ':user_id'         => $userId,
        ]);

        respondOrRedirect(['success' => true, 'message' => 'Subject updated.'], '../subjects.html');
    }

    $stmt = $pdo->prepare(
        'INSERT INTO SUBJECTS (UserID, SubjectName, InstructorName, CreditHours, SectionType)
         VALUES (:user_id, :subject_name, :instructor_name, :credit_hours, :section_type)'
    );
    $stmt->execute([
        ':user_id'         => $userId,
        ':subject_name'    => $subjectName,
        ':instructor_name' => $instructorName !== '' ? $instructorName : null,
        ':credit_hours'    => $creditHours,
        ':section_type'    => $sectionType,
    ]);

    respondOrRedirect([
        'success'    => true,
        'message'    => 'Subject added.',
        'subject_id' => (int) $pdo->lastInsertId(),
    ], '../subjects.html', 201);
}

jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
