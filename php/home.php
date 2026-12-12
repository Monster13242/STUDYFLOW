<?php
/**
 * Home Dashboard Endpoint (index.html)
 * Returns current server date, user banner info, summary stats, upcoming exams, and preview tasks.
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$userId = requireAuth();
$pdo = getDB();

$userStmt = $pdo->prepare(
    'SELECT UserID, FullName, Email, University, Faculty, AcademicYear, Major, Minor, AvatarURL
     FROM USERS
     WHERE UserID = :user_id
     LIMIT 1'
);
$userStmt->execute([':user_id' => $userId]);
$user = $userStmt->fetch();

if (!$user) {
    jsonResponse(['success' => false, 'message' => 'User account not found.'], 404);
}

// Clear stale disk-based AvatarURL if a legacy value exists without file on disk
if (!empty($user['AvatarURL']) && strpos((string) $user['AvatarURL'], 'php/file.php') === false) {
    $legacyPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, (string) $user['AvatarURL']);
    if (!is_file($legacyPath)) {
        $user['AvatarURL'] = null;
    }
}

$subCountStmt = $pdo->prepare('SELECT COUNT(*) AS total FROM SUBJECTS WHERE UserID = :user_id');
$subCountStmt->execute([':user_id' => $userId]);
$subjectsCount = (int) $subCountStmt->fetchColumn();

$taskStatsStmt = $pdo->prepare(
    "SELECT
        COUNT(*) AS total_tasks,
        SUM(CASE WHEN Status = 'Completed' THEN 1 ELSE 0 END) AS completed_tasks
     FROM TASKS
     WHERE UserID = :user_id"
);
$taskStatsStmt->execute([':user_id' => $userId]);
$taskStats = $taskStatsStmt->fetch();

$totalTasks = (int) ($taskStats['total_tasks'] ?? 0);
$completedTasks = (int) ($taskStats['completed_tasks'] ?? 0);
$completionRate = $totalTasks > 0 ? (int) round(($completedTasks / $totalTasks) * 100) : 0;

$examsStmt = $pdo->prepare(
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
$examsStmt->execute([':user_id' => $userId]);
$upcomingExams = $examsStmt->fetchAll();

$tasksStmt = $pdo->prepare(
    "SELECT
        t.TaskID,
        t.SubjectID,
        COALESCE(s.SubjectName, '') AS SubjectName,
        t.TaskName,
        t.Priority,
        t.Status,
        t.DueDate
     FROM TASKS t
     LEFT JOIN SUBJECTS s ON t.SubjectID = s.SubjectID
     WHERE t.UserID = :user_id
     ORDER BY t.DueDate ASC, t.TaskID DESC
     LIMIT 4"
);
$tasksStmt->execute([':user_id' => $userId]);
$previewTasks = $tasksStmt->fetchAll();

jsonResponse([
    'success'      => true,
    'current_date' => [
        'iso'       => date('Y-m-d'),
        'formatted' => date('l, F j, Y'),
    ],
    'user'         => $user,
    'stats'        => [
        'subjects_count'  => $subjectsCount,
        'tasks_count'     => $totalTasks,
        'completed_tasks' => $completedTasks,
        'completion_rate' => $completionRate,
    ],
    'exams'        => $upcomingExams,
    'tasks'        => $previewTasks,
]);
