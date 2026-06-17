-- =====================================================
-- DROP EXISTING DATABASE IF NEEDED (OPTIONAL)
-- =====================================================
DROP DATABASE IF EXISTS academic_system;
CREATE DATABASE academic_system;
USE academic_system;

-- =====================================================
-- USERS TABLE
-- =====================================================
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    college_email VARCHAR(100) UNIQUE DEFAULT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'faculty', 'student', 'parent') NOT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    address TEXT DEFAULT NULL,
    profile_pic VARCHAR(255) DEFAULT NULL,
    last_login DATETIME DEFAULT NULL,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- STUDENTS TABLE
-- =====================================================
CREATE TABLE students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE,
    student_id VARCHAR(20) UNIQUE NOT NULL,
    class_id INT DEFAULT NULL,
    roll_number VARCHAR(20) DEFAULT NULL,
    father_name VARCHAR(100) DEFAULT NULL,
    mother_name VARCHAR(100) DEFAULT NULL,
    date_of_birth DATE DEFAULT NULL,
    gender ENUM('male', 'female', 'other') DEFAULT NULL,
    blood_group VARCHAR(5) DEFAULT NULL,
    admission_date DATE DEFAULT NULL,
    graduation_date DATE DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- FACULTY TABLE
-- =====================================================
CREATE TABLE faculty (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE,
    faculty_id VARCHAR(20) UNIQUE NOT NULL,
    qualification VARCHAR(200) DEFAULT NULL,
    specialization VARCHAR(100) DEFAULT NULL,
    experience_years INT DEFAULT 0,
    joining_date DATE DEFAULT NULL,
    designation VARCHAR(100) DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- PARENTS TABLE
-- =====================================================
CREATE TABLE parents (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT UNIQUE,
    occupation VARCHAR(100) DEFAULT NULL,
    annual_income DECIMAL(10,2) DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================================
-- PARENT-STUDENT LINKING
-- =====================================================
CREATE TABLE parent_student (
    id INT PRIMARY KEY AUTO_INCREMENT,
    parent_id INT NOT NULL,
    student_id INT NOT NULL,
    relationship VARCHAR(50) DEFAULT NULL,
    is_primary BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- =====================================================
-- CLASSES TABLE
-- =====================================================
CREATE TABLE classes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    class_name VARCHAR(50) NOT NULL,
    section VARCHAR(10) DEFAULT NULL,
    academic_year VARCHAR(20) DEFAULT NULL,
    faculty_id INT DEFAULT NULL,
    room_number VARCHAR(20) DEFAULT NULL,
    capacity INT DEFAULT 40,
    FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
);

-- =====================================================
-- SUBJECTS TABLE
-- =====================================================
CREATE TABLE subjects (
    id INT PRIMARY KEY AUTO_INCREMENT,
    subject_name VARCHAR(100) NOT NULL,
    subject_code VARCHAR(20) DEFAULT NULL,
    class_id INT DEFAULT NULL,
    faculty_id INT DEFAULT NULL,
    is_elective BOOLEAN DEFAULT FALSE,
    credits INT DEFAULT 1,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
);

-- =====================================================
-- TIMETABLE
-- =====================================================
CREATE TABLE timetable (
    id INT PRIMARY KEY AUTO_INCREMENT,
    class_id INT DEFAULT NULL,
    subject_id INT DEFAULT NULL,
    faculty_id INT DEFAULT NULL,
    day_of_week ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday') DEFAULT NULL,
    start_time TIME DEFAULT NULL,
    end_time TIME DEFAULT NULL,
    room_number VARCHAR(20) DEFAULT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
    FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
);

-- =====================================================
-- ATTENDANCE
-- =====================================================
CREATE TABLE attendance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT DEFAULT NULL,
    class_id INT DEFAULT NULL,
    subject_id INT DEFAULT NULL,
    date DATE DEFAULT NULL,
    status ENUM('present', 'absent', 'late', 'excused') DEFAULT 'absent',
    remarks TEXT DEFAULT NULL,
    periods_taken INT DEFAULT 1,
    marked_by INT DEFAULT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
    FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- ASSIGNMENTS
-- =====================================================
CREATE TABLE assignments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    subject_id INT DEFAULT NULL,
    faculty_id INT DEFAULT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT DEFAULT NULL,
    due_date DATETIME DEFAULT NULL,
    total_marks INT DEFAULT NULL,
    attachment_url VARCHAR(500) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
    FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE SET NULL
);

-- =====================================================
-- SUBMISSIONS
-- =====================================================
CREATE TABLE submissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    assignment_id INT DEFAULT NULL,
    student_id INT DEFAULT NULL,
    submission_text TEXT DEFAULT NULL,
    attachment_url VARCHAR(500) DEFAULT NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    marks_obtained INT DEFAULT NULL,
    feedback TEXT DEFAULT NULL,
    FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE SET NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL
);

-- =====================================================
-- GRADES
-- =====================================================
CREATE TABLE grades (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT DEFAULT NULL,
    subject_id INT DEFAULT NULL,
    exam_type ENUM('Quiz', 'Assignment', 'Mid Term', 'Final Term', 'Practical') DEFAULT NULL,
    marks_obtained DECIMAL(5,2) DEFAULT NULL,
    total_marks DECIMAL(5,2) DEFAULT NULL,
    percentage DECIMAL(5,2) DEFAULT NULL,
    grade VARCHAR(2) DEFAULT NULL,
    exam_date DATE DEFAULT NULL,
    remarks TEXT DEFAULT NULL,
    entered_by INT DEFAULT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
    FOREIGN KEY (entered_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- REPORT CARDS
-- =====================================================
CREATE TABLE report_cards (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT DEFAULT NULL,
    term VARCHAR(50) DEFAULT NULL,
    academic_year VARCHAR(20) DEFAULT NULL,
    file_path VARCHAR(500) DEFAULT NULL,
    generated_date DATE DEFAULT NULL,
    is_published BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL
);

-- =====================================================
-- EXAM SCHEDULES
-- =====================================================
CREATE TABLE exam_schedules (
    id INT PRIMARY KEY AUTO_INCREMENT,
    exam_name VARCHAR(100) DEFAULT NULL,
    class_id INT DEFAULT NULL,
    subject_id INT DEFAULT NULL,
    exam_date DATE DEFAULT NULL,
    start_time TIME DEFAULT NULL,
    end_time TIME DEFAULT NULL,
    room_number VARCHAR(20) DEFAULT NULL,
    total_marks INT DEFAULT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

-- =====================================================
-- COURSE REGISTRATION
-- =====================================================
CREATE TABLE course_registrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT DEFAULT NULL,
    subject_id INT DEFAULT NULL,
    registration_date DATE DEFAULT NULL,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    semester VARCHAR(20) DEFAULT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

-- =====================================================
-- FEES
-- =====================================================
CREATE TABLE fees (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id INT DEFAULT NULL,
    fee_type VARCHAR(100) DEFAULT NULL,
    amount DECIMAL(10,2) DEFAULT NULL,
    due_date DATE DEFAULT NULL,
    paid_date DATE DEFAULT NULL,
    status ENUM('paid', 'pending', 'overdue', 'partial') DEFAULT 'pending',
    payment_method ENUM('cash', 'card', 'online', 'bank_transfer') DEFAULT NULL,
    transaction_id VARCHAR(100) DEFAULT NULL,
    receipt_url VARCHAR(500) DEFAULT NULL,
    late_fee DECIMAL(10,2) DEFAULT 0,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL
);

-- =====================================================
-- FEE STRUCTURES
-- =====================================================
CREATE TABLE fee_structures (
    id INT PRIMARY KEY AUTO_INCREMENT,
    class_id INT DEFAULT NULL,
    fee_type VARCHAR(100) DEFAULT NULL,
    amount DECIMAL(10,2) DEFAULT NULL,
    academic_year VARCHAR(20) DEFAULT NULL,
    due_date DATE DEFAULT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL
);

-- =====================================================
-- ANNOUNCEMENTS
-- =====================================================
CREATE TABLE announcements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(200) NOT NULL,
    content TEXT DEFAULT NULL,
    target_role ENUM('all', 'admin', 'faculty', 'student', 'parent') DEFAULT 'all',
    class_id INT DEFAULT NULL,
    created_by INT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expiry_date DATE DEFAULT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- MESSAGES
-- =====================================================
CREATE TABLE messages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    sender_id INT DEFAULT NULL,
    receiver_id INT DEFAULT NULL,
    subject VARCHAR(200) DEFAULT NULL,
    message TEXT DEFAULT NULL,
    attachment_url VARCHAR(500) DEFAULT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- NOTIFICATIONS
-- =====================================================
CREATE TABLE notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT DEFAULT NULL,
    title VARCHAR(200) DEFAULT NULL,
    message TEXT DEFAULT NULL,
    type VARCHAR(50) DEFAULT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- BACKUP LOGS
-- =====================================================
CREATE TABLE backup_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    backup_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    backup_type VARCHAR(50) DEFAULT NULL,
    file_name VARCHAR(255) DEFAULT NULL,
    file_size VARCHAR(50) DEFAULT NULL,
    created_by INT DEFAULT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- PENDING REGISTRATIONS (For Student/Faculty to Register)
-- =====================================================
CREATE TABLE pending_registrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    registration_type ENUM('student', 'faculty') NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    address TEXT DEFAULT NULL,
    class_id INT DEFAULT NULL,
    father_name VARCHAR(100) DEFAULT NULL,
    mother_name VARCHAR(100) DEFAULT NULL,
    date_of_birth DATE DEFAULT NULL,
    gender ENUM('male', 'female', 'other') DEFAULT NULL,
    blood_group VARCHAR(5) DEFAULT NULL,
    qualification VARCHAR(200) DEFAULT NULL,
    specialization VARCHAR(100) DEFAULT NULL,
    experience_years INT DEFAULT 0,
    joining_date DATE DEFAULT NULL,
    designation VARCHAR(100) DEFAULT NULL,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_by INT DEFAULT NULL,
    reviewed_at DATETIME DEFAULT NULL,
    rejection_reason TEXT DEFAULT NULL,
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- =====================================================
-- INSERT DATA (EXACTLY 5 VALUES PER TABLE)
-- =====================================================
-- =====================================================

-- =====================================================
-- 1. USERS (5 values)
-- =====================================================
INSERT INTO users (full_name, email, password, role, phone, status) VALUES 
('Admin User', 'admin@coolgre.edu', 'admin123', 'admin', '9999999901', 'active'),
('Dr. Amit Sharma', 'amit.sharma@coolgre.edu', 'faculty123', 'faculty', '9999999902', 'active'),
('Prof. Priya Patel', 'priya.patel@coolgre.edu', 'faculty123', 'faculty', '9999999903', 'active'),
('Rahul Verma', 'rahul.verma@coolgre.edu', 'student123', 'student', '9999999904', 'active'),
('Raj Verma', 'raj.verma@parent.coolgre.edu', 'parent123', 'parent', '9999999905', 'active');

-- =====================================================
-- 2. FACULTY (5 values)
-- =====================================================
INSERT INTO faculty (user_id, faculty_id, qualification, specialization, experience_years, joining_date, designation) VALUES 
(2, 'FAC001', 'Ph.D. Computer Science', 'AI & Machine Learning', 12, '2020-06-01', 'Professor'),
(3, 'FAC002', 'M.Tech CSE', 'Data Structures', 8, '2021-07-15', 'Associate Professor'),
(2, 'FAC003', 'Ph.D. Electronics', 'VLSI Design', 15, '2018-08-10', 'Professor'),
(3, 'FAC004', 'M.Tech Mechanical', 'Thermal Engineering', 10, '2019-09-01', 'Professor'),
(2, 'FAC005', 'Ph.D. Mathematics', 'Applied Maths', 20, '2015-01-10', 'Senior Professor');

-- =====================================================
-- 3. STUDENTS (5 values)
-- =====================================================
INSERT INTO students (user_id, student_id, class_id, roll_number, father_name, mother_name, date_of_birth, gender, blood_group, admission_date) VALUES 
(4, 'CSE001', 1, '101', 'Raj Verma', 'Sunita Verma', '2005-03-15', 'male', 'O+', '2023-08-01'),
(4, 'CSE002', 1, '102', 'Rajesh Gupta', 'Meena Gupta', '2005-05-20', 'female', 'A+', '2023-08-01'),
(4, 'CSE003', 1, '103', 'Sanjay Patel', 'Geeta Patel', '2005-07-10', 'male', 'B+', '2023-08-01'),
(4, 'ECE001', 2, '201', 'Rakesh Sharma', 'Kavita Sharma', '2005-01-25', 'female', 'AB+', '2023-08-01'),
(4, 'ECE002', 2, '202', 'Vikram Singh', 'Poonam Singh', '2005-09-12', 'male', 'O-', '2023-08-01');

-- =====================================================
-- 4. PARENTS (5 values)
-- =====================================================
INSERT INTO parents (user_id, occupation, annual_income) VALUES 
(5, 'Software Engineer', 850000),
(5, 'Doctor', 1200000),
(5, 'Businessman', 1500000),
(5, 'Professor', 600000),
(5, 'Government Officer', 900000);

-- =====================================================
-- 5. PARENT-STUDENT LINKING (5 values)
-- =====================================================
INSERT INTO parent_student (parent_id, student_id, relationship, is_primary) VALUES 
(1, 1, 'Father', TRUE),
(1, 2, 'Father', TRUE),
(2, 3, 'Mother', TRUE),
(2, 4, 'Mother', TRUE),
(3, 5, 'Father', TRUE);

-- =====================================================
-- 6. CLASSES (5 values)
-- =====================================================
INSERT INTO classes (class_name, section, academic_year, faculty_id, room_number, capacity) VALUES 
('Computer Science Engineering', 'A', '2024-2025', 1, 'CS Lab 1', 60),
('Computer Science Engineering', 'B', '2024-2025', 2, 'CS Lab 2', 60),
('Electronics Engineering', 'A', '2024-2025', 3, 'EC Lab 1', 50),
('Mechanical Engineering', 'A', '2024-2025', 4, 'ME Lab 1', 55),
('Information Technology', 'A', '2024-2025', 5, 'IT Lab 1', 60);

-- =====================================================
-- 7. SUBJECTS (5 values)
-- =====================================================
INSERT INTO subjects (subject_name, subject_code, class_id, faculty_id, is_elective, credits) VALUES 
('Programming for Problem Solving', 'CS101', 1, 1, FALSE, 4),
('Data Structures', 'CS201', 1, 2, FALSE, 4),
('Database Management Systems', 'CS301', 1, 1, FALSE, 4),
('Operating Systems', 'CS302', 1, 2, FALSE, 4),
('Computer Networks', 'CS303', 1, 1, FALSE, 4);

-- =====================================================
-- 8. TIMETABLE (5 values)
-- =====================================================
INSERT INTO timetable (class_id, subject_id, faculty_id, day_of_week, start_time, end_time, room_number) VALUES 
(1, 1, 1, 'Monday', '09:00:00', '10:00:00', 'CS Lab 1'),
(1, 2, 2, 'Monday', '10:00:00', '11:00:00', 'CS Lab 1'),
(1, 3, 1, 'Tuesday', '09:00:00', '10:00:00', 'CS Lab 1'),
(1, 4, 2, 'Wednesday', '09:00:00', '10:00:00', 'CS Lab 1'),
(1, 5, 1, 'Thursday', '09:00:00', '10:00:00', 'CS Lab 1');

-- =====================================================
-- 9. ATTENDANCE (5 values)
-- =====================================================
INSERT INTO attendance (student_id, class_id, subject_id, date, status, marked_by) VALUES 
(1, 1, 1, CURDATE(), 'present', 1),
(2, 1, 1, CURDATE(), 'present', 1),
(3, 1, 1, CURDATE(), 'absent', 1),
(4, 1, 1, CURDATE(), 'present', 1),
(5, 1, 1, CURDATE(), 'late', 1);

-- =====================================================
-- 10. ASSIGNMENTS (5 values)
-- =====================================================
INSERT INTO assignments (subject_id, faculty_id, title, description, due_date, total_marks) VALUES 
(1, 1, 'Python Basics', 'Write 10 Python programs on loops and functions', DATE_ADD(NOW(), INTERVAL 7 DAY), 50),
(2, 2, 'Stack Implementation', 'Implement stack using array and linked list', DATE_ADD(NOW(), INTERVAL 10 DAY), 100),
(3, 1, 'SQL Queries', 'Write 20 complex SQL queries with joins', DATE_ADD(NOW(), INTERVAL 5 DAY), 50),
(4, 2, 'Process Scheduling', 'Simulate CPU scheduling algorithms', DATE_ADD(NOW(), INTERVAL 12 DAY), 100),
(5, 1, 'TCP/IP Model', 'Explain TCP/IP layers with examples', DATE_ADD(NOW(), INTERVAL 8 DAY), 50);

-- =====================================================
-- 11. SUBMISSIONS (5 values)
-- =====================================================
INSERT INTO submissions (assignment_id, student_id, submission_text, attachment_url, marks_obtained, feedback) VALUES 
(1, 1, 'Completed all 10 programs', '/uploads/rahul_python.zip', 45, 'Good work, keep it up'),
(1, 2, 'Submitted 8 programs', '/uploads/neha_python.zip', 40, 'Complete remaining 2 programs'),
(2, 1, 'Stack implementation completed', '/uploads/rahul_stack.cpp', 90, 'Excellent implementation'),
(3, 2, 'All 20 SQL queries written', '/uploads/neha_sql.txt', 48, 'Perfect, well done'),
(4, 1, 'All algorithms implemented', '/uploads/rahul_scheduling.c', 85, 'Well documented');

-- =====================================================
-- 12. GRADES (5 values)
-- =====================================================
INSERT INTO grades (student_id, subject_id, exam_type, marks_obtained, total_marks, percentage, grade, exam_date, entered_by) VALUES 
(1, 1, 'Mid Term', 85, 100, 85.00, 'A', '2024-12-15', 1),
(1, 2, 'Mid Term', 78, 100, 78.00, 'B+', '2024-12-15', 1),
(2, 1, 'Mid Term', 92, 100, 92.00, 'A+', '2024-12-15', 1),
(2, 2, 'Mid Term', 88, 100, 88.00, 'A', '2024-12-15', 1),
(3, 1, 'Mid Term', 65, 100, 65.00, 'C', '2024-12-15', 1);

-- =====================================================
-- 13. REPORT CARDS (5 values)
-- =====================================================
INSERT INTO report_cards (student_id, term, academic_year, file_path, generated_date, is_published) VALUES 
(1, 'Semester 1', '2024-2025', '/reports/CSE001_S1.pdf', '2024-12-20', TRUE),
(2, 'Semester 1', '2024-2025', '/reports/CSE002_S1.pdf', '2024-12-20', TRUE),
(3, 'Semester 1', '2024-2025', '/reports/CSE003_S1.pdf', '2024-12-20', TRUE),
(4, 'Semester 1', '2024-2025', '/reports/ECE001_S1.pdf', '2024-12-20', TRUE),
(5, 'Semester 1', '2024-2025', '/reports/ECE002_S1.pdf', '2024-12-20', FALSE);

-- =====================================================
-- 14. EXAM SCHEDULES (5 values)
-- =====================================================
INSERT INTO exam_schedules (exam_name, class_id, subject_id, exam_date, start_time, end_time, room_number, total_marks) VALUES 
('Mid Semester Exams', 1, 1, '2024-12-15', '09:00:00', '12:00:00', 'Main Hall A', 100),
('Mid Semester Exams', 1, 2, '2024-12-16', '09:00:00', '12:00:00', 'Main Hall A', 100),
('Mid Semester Exams', 1, 3, '2024-12-17', '09:00:00', '12:00:00', 'Main Hall B', 100),
('End Semester Exams', 1, 1, '2025-03-20', '09:00:00', '12:00:00', 'Main Hall A', 100),
('End Semester Exams', 1, 2, '2025-03-21', '09:00:00', '12:00:00', 'Main Hall A', 100);

-- =====================================================
-- 15. COURSE REGISTRATIONS (5 values)
-- =====================================================
INSERT INTO course_registrations (student_id, subject_id, registration_date, status, semester) VALUES 
(1, 4, '2024-07-01', 'approved', 'Semester 3'),
(2, 4, '2024-07-01', 'approved', 'Semester 3'),
(3, 4, '2024-07-01', 'pending', 'Semester 3'),
(1, 5, '2024-07-01', 'approved', 'Semester 3'),
(2, 5, '2024-07-01', 'rejected', 'Semester 3');

-- =====================================================
-- 16. FEES (5 values)
-- =====================================================
INSERT INTO fees (student_id, fee_type, amount, due_date, status, payment_method, transaction_id) VALUES 
(1, 'Tuition Fee', 50000, '2024-04-10', 'paid', 'online', 'TXN001'),
(1, 'Library Fee', 2000, '2024-04-10', 'paid', 'online', 'TXN002'),
(2, 'Tuition Fee', 50000, '2024-04-10', 'pending', NULL, NULL),
(3, 'Tuition Fee', 50000, '2024-04-10', 'overdue', NULL, NULL),
(4, 'Tuition Fee', 45000, '2024-04-10', 'paid', 'cash', 'CASH001');

-- =====================================================
-- 17. FEE STRUCTURES (5 values)
-- =====================================================
INSERT INTO fee_structures (class_id, fee_type, amount, academic_year, due_date) VALUES 
(1, 'Tuition Fee', 50000, '2024-2025', '2024-04-10'),
(1, 'Library Fee', 2000, '2024-2025', '2024-04-10'),
(1, 'Sports Fee', 1500, '2024-2025', '2024-04-10'),
(2, 'Tuition Fee', 50000, '2024-2025', '2024-04-10'),
(3, 'Tuition Fee', 45000, '2024-2025', '2024-04-10');

-- =====================================================
-- 18. ANNOUNCEMENTS (5 values)
-- =====================================================
INSERT INTO announcements (title, content, target_role, created_by, expiry_date) VALUES 
('Welcome to Coolgre Engineering College', 'Welcome to the new academic year 2024-2025 at Coolgre', 'all', 1, DATE_ADD(NOW(), INTERVAL 30 DAY)),
('Mid Semester Exams Schedule', 'Mid semester exams will start from December 15, 2024', 'student', 1, '2024-12-20'),
('Faculty Development Program', 'All faculty members attend FDP on Monday', 'faculty', 1, DATE_ADD(NOW(), INTERVAL 7 DAY)),
('Fee Payment Deadline', 'Last date to pay semester fees is April 10, 2024', 'parent', 1, '2024-04-10'),
('Holiday Notice', 'College will remain closed on Republic Day - January 26', 'all', 1, '2024-01-27');

-- =====================================================
-- 19. MESSAGES (5 values)
-- =====================================================
INSERT INTO messages (sender_id, receiver_id, subject, message, is_read) VALUES 
(5, 2, 'Query about attendance', 'My son Rahul was absent yesterday due to fever, please mark him present', FALSE),
(2, 5, 'Re: Query about attendance', 'Please provide medical certificate for the same', TRUE),
(4, 3, 'Assignment doubt', 'I have a question about the programming assignment', FALSE),
(3, 4, 'Re: Assignment doubt', 'Please come to my office hours tomorrow at 3 PM', TRUE),
(5, 1, 'Fee payment issue', 'I have paid the fees but the status still shows pending', FALSE);

-- =====================================================
-- 20. NOTIFICATIONS (5 values)
-- =====================================================
INSERT INTO notifications (user_id, title, message, type, is_read) VALUES 
(4, 'New Assignment Posted', 'Programming assignment posted for Data Structures course', 'assignment', FALSE),
(4, 'Attendance Alert', 'Your attendance is below 75%. Please maintain regular attendance', 'attendance', FALSE),
(5, 'Fee Reminder', 'Your fee payment deadline is approaching on April 10', 'fee', FALSE),
(2, 'Grade Posted', 'Your Mid Semester grades have been published', 'grade', FALSE),
(1, 'Exam Schedule Published', 'Mid semester exam schedule has been published', 'exam', FALSE);

-- =====================================================
-- 21. BACKUP LOGS (5 values)
-- =====================================================
INSERT INTO backup_logs (backup_type, file_name, file_size, created_by) VALUES 
('full', 'backup_coolgre_2024_01_01.sql', '25.5 MB', 1),
('full', 'backup_coolgre_2024_02_01.sql', '26.2 MB', 1),
('incremental', 'backup_coolgre_2024_03_01.sql', '5.8 MB', 1),
('full', 'backup_coolgre_2024_04_01.sql', '27.1 MB', 1),
('incremental', 'backup_coolgre_2024_05_01.sql', '6.3 MB', 1);

