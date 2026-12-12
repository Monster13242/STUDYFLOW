-- =====================================================
-- StudyFlow Database - Full Schema
-- =====================================================

CREATE DATABASE IF NOT EXISTS studyflow
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE studyflow;

-- =====================================================
-- 1. USERS
-- =====================================================
CREATE TABLE IF NOT EXISTS USERS (
    UserID BIGINT AUTO_INCREMENT PRIMARY KEY,

    FullName VARCHAR(100) NOT NULL,
    Email VARCHAR(255) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,

    University VARCHAR(150) NULL,
    Faculty VARCHAR(150) NULL,
    AcademicYear INT NULL,
    Major VARCHAR(100) NULL,
    Minor VARCHAR(100) NULL,

    AvatarURL VARCHAR(500) NULL,
    AvatarMime VARCHAR(100) NULL,
    AvatarData LONGBLOB NULL,

    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 2. SUBJECTS
-- =====================================================
CREATE TABLE IF NOT EXISTS SUBJECTS (
    SubjectID INT AUTO_INCREMENT PRIMARY KEY,
    UserID BIGINT NOT NULL,

    SubjectName VARCHAR(100) NOT NULL,
    InstructorName VARCHAR(100) NULL,

    CreditHours INT NOT NULL DEFAULT 3,
    SectionType ENUM('Theoretical', 'Practical') NOT NULL
        DEFAULT 'Theoretical',

    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (UserID)
        REFERENCES USERS(UserID)
        ON DELETE CASCADE,

    INDEX idx_user_subjects (UserID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 3. TASKS
-- =====================================================
CREATE TABLE IF NOT EXISTS TASKS (
    TaskID INT AUTO_INCREMENT PRIMARY KEY,
    UserID BIGINT NOT NULL,
    SubjectID INT NULL,

    TaskName VARCHAR(200) NOT NULL,
    Description TEXT NULL,

    Priority ENUM('Low', 'Medium', 'High') NOT NULL
        DEFAULT 'Medium',

    Status ENUM('To Do', 'In Progress', 'Completed') NOT NULL
        DEFAULT 'To Do',

    DueDate DATE NOT NULL,

    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (UserID)
        REFERENCES USERS(UserID)
        ON DELETE CASCADE,

    FOREIGN KEY (SubjectID)
        REFERENCES SUBJECTS(SubjectID)
        ON DELETE SET NULL,

    INDEX idx_user_tasks (UserID, Status),
    INDEX idx_task_due_date (UserID, DueDate),
    INDEX idx_task_subject (SubjectID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 4. EXAMS
-- =====================================================
CREATE TABLE IF NOT EXISTS EXAMS (
    ExamID INT AUTO_INCREMENT PRIMARY KEY,
    UserID BIGINT NOT NULL,
    SubjectID INT NULL,

    ExamName VARCHAR(150) NOT NULL,
    ExamDate DATE NOT NULL,
    ExamHour TIME NOT NULL,

    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (UserID)
        REFERENCES USERS(UserID)
        ON DELETE CASCADE,

    FOREIGN KEY (SubjectID)
        REFERENCES SUBJECTS(SubjectID)
        ON DELETE SET NULL,

    INDEX idx_exam_date (UserID, ExamDate),
    INDEX idx_exam_subject (SubjectID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =====================================================
-- 5. LECTURE_MATERIALS
-- =====================================================
CREATE TABLE IF NOT EXISTS LECTURE_MATERIALS (
    MaterialID INT AUTO_INCREMENT PRIMARY KEY,
    SubjectID INT NOT NULL,

    Title VARCHAR(200) NOT NULL,

    FileURL VARCHAR(500) NOT NULL,
    FileName VARCHAR(255) NULL,
    FileMime VARCHAR(100) NULL,
    FileSize INT NULL,
    FileType VARCHAR(50) NULL,
    FileData LONGBLOB NULL,

    UploadedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (SubjectID)
        REFERENCES SUBJECTS(SubjectID)
        ON DELETE CASCADE,

    INDEX idx_material_subject (SubjectID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
