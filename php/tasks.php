<?php
/**
 * Tasks CRUD Endpoint (TASKS table)
 * GET: List user tasks (supports ?status= filtering)
 * POST: create | update | toggle | delete task for the logged-in user
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$userId = requireAuth();
$pdo = getDB();

$allowedPriorities = ['Low', 'Medium', 'High'];
$allowedStatuses = ['To Do', 'In Progress', 'Completed'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $statusFilter = trim((string) ($_GET['status'] ?? ''));

    $sql = "SELECT
                t.TaskID,
                t.SubjectID,
                COALESCE(s.SubjectName, '') AS SubjectName,
                t.TaskName,
                t.Description,
                t.Priority,
                t.Status,
                t.DueDate,
                t.CreatedAt
            FROM TASKS t
            LEFT JOIN SUBJECTS s ON t.SubjectID = s.SubjectID
            WHERE t.UserID = :user_id";

    $params = [':user_id' => $userId];

    if ($statusFilter !== '' && in_array($statusFilter, $allowedStatuses, true)) {
        $sql .= ' AND t.Status = :status';
        $params[':status'] = $statusFilter;
    }

    $sql .= ' ORDER BY t.DueDate ASC, t.TaskID DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    jsonResponse(['success' => true, 'tasks' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = getRequestData();
    $action = (string) ($data['action'] ?? 'create');

    if ($action === 'delete') {
        $taskId = (int) ($data['task_id'] ?? 0);
        if ($taskId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid TaskID.'], 422);
        }

        $stmt = $pdo->prepare('DELETE FROM TASKS WHERE TaskID = :task_id AND UserID = :user_id');
        $stmt->execute([':task_id' => $taskId, ':user_id' => $userId]);

        respondOrRedirect(['success' => true, 'message' => 'Task deleted.'], '../tasks.html');
    }

    if ($action === 'toggle') {
        $taskId = (int) ($data['task_id'] ?? 0);
        if ($taskId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid TaskID.'], 422);
        }

        $stmt = $pdo->prepare(
            "UPDATE TASKS
             SET Status = CASE WHEN Status = 'Completed' THEN 'To Do' ELSE 'Completed' END
             WHERE TaskID = :task_id AND UserID = :user_id"
        );
        $stmt->execute([':task_id' => $taskId, ':user_id' => $userId]);

        respondOrRedirect(['success' => true, 'message' => 'Task status toggled.'], '../tasks.html');
    }

    $taskName = trim((string) ($data['task_name'] ?? ''));
    $subjectIdRaw = trim((string) ($data['subject_id'] ?? ''));
    $description = trim((string) ($data['description'] ?? ''));
    $priority = (string) ($data['priority'] ?? 'Medium');
    $status = (string) ($data['status'] ?? 'To Do');
    $dueDate = trim((string) ($data['due_date'] ?? ''));

    if ($taskName === '' || strLength($taskName) > 200) {
        jsonResponse(['success' => false, 'message' => 'Task name is required (max 200 chars).'], 422);
    }

    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dueDate)) {
        jsonResponse(['success' => false, 'message' => 'Valid due date (YYYY-MM-DD) is required.'], 422);
    }

    if (!in_array($priority, $allowedPriorities, true)) {
        $priority = 'Medium';
    }
    if (!in_array($status, $allowedStatuses, true)) {
        $status = 'To Do';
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

    if ($action === 'update') {
        $taskId = (int) ($data['task_id'] ?? 0);
        if ($taskId <= 0) {
            jsonResponse(['success' => false, 'message' => 'Invalid TaskID.'], 422);
        }

        $stmt = $pdo->prepare(
            'UPDATE TASKS
             SET SubjectID = :subject_id,
                 TaskName = :task_name,
                 Description = :description,
                 Priority = :priority,
                 Status = :status,
                 DueDate = :due_date
             WHERE TaskID = :task_id AND UserID = :user_id'
        );
        $stmt->execute([
            ':subject_id'  => $subjectId,
            ':task_name'   => $taskName,
            ':description' => $description !== '' ? $description : null,
            ':priority'    => $priority,
            ':status'      => $status,
            ':due_date'    => $dueDate,
            ':task_id'     => $taskId,
            ':user_id'     => $userId,
        ]);

        respondOrRedirect(['success' => true, 'message' => 'Task updated.'], '../tasks.html');
    }

    $stmt = $pdo->prepare(
        'INSERT INTO TASKS (UserID, SubjectID, TaskName, Description, Priority, Status, DueDate)
         VALUES (:user_id, :subject_id, :task_name, :description, :priority, :status, :due_date)'
    );
    $stmt->execute([
        ':user_id'     => $userId,
        ':subject_id'  => $subjectId,
        ':task_name'   => $taskName,
        ':description' => $description !== '' ? $description : null,
        ':priority'    => $priority,
        ':status'      => $status,
        ':due_date'    => $dueDate,
    ]);

    respondOrRedirect([
        'success' => true,
        'message' => 'Task added.',
        'task_id' => (int) $pdo->lastInsertId(),
    ], '../tasks.html', 201);
}

jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
