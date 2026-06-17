const express = require('express');
const db = require('./db');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const uploadsDir = path.join(__dirname, 'uploads');
const submissionUploadsDir = path.join(uploadsDir, 'submissions');
const assignmentUploadsDir = path.join(uploadsDir, 'assignments');
if(!fs.existsSync(uploadsDir)) {
	fs.mkdirSync(uploadsDir);
}
if(!fs.existsSync(submissionUploadsDir)) {
	fs.mkdirSync(submissionUploadsDir, { recursive: true });
}
if(!fs.existsSync(assignmentUploadsDir)) {
	fs.mkdirSync(assignmentUploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

const PORT = 5000;

const roleMap = {
	students: 'student',
	student: 'student',
	faculty: 'faculty',
	parents: 'parent',
	parent: 'parent',
	all: 'all'
};

function sendDbError(res, err, message = 'Database error') {
	return res.status(500).json({ success: false, message, error: err.message });
}

function runQuery(sql, values = []) {
	return new Promise((resolve, reject) => {
		db.query(sql, values, (err, result) => {
			if(err) return reject(err);
			resolve(result);
		});
	});
}

function generateCollegeEmail(fullName) {
	const parts = fullName.trim().toLowerCase().split(' ');
	const firstName = parts[0];
	const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
	const email = lastName ? `${firstName}.${lastName}@coolgre.edu` : `${firstName}@coolgre.edu`;
	return email;
}

async function ensureAttendancePeriodsColumn() {
	const rows = await runQuery(`
		SELECT COUNT(*) AS count
		FROM information_schema.columns
		WHERE table_schema = DATABASE()
		AND table_name = 'attendance'
		AND column_name = 'periods_taken'
	`);

	if(!rows.length || Number(rows[0].count) === 0) {
		await runQuery('ALTER TABLE attendance ADD COLUMN periods_taken INT NOT NULL DEFAULT 1 AFTER remarks');
	}
}

async function ensureCollegeEmailColumn() {
	const rows = await runQuery(`
		SELECT COUNT(*) AS count
		FROM information_schema.columns
		WHERE table_schema = DATABASE()
		AND table_name = 'users'
		AND column_name = 'college_email'
	`);

	if(!rows.length || Number(rows[0].count) === 0) {
		await runQuery('ALTER TABLE users ADD COLUMN college_email VARCHAR(100) UNIQUE DEFAULT NULL AFTER email');
	}
}

async function ensurePendingRegistrationsTable() {
	await runQuery(`
		CREATE TABLE IF NOT EXISTS pending_registrations (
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
		)
	`);
}

async function getRequestUser(req) {
	const userId = Number(req.headers['x-user-id']);
	if(!Number.isFinite(userId)) {
		return null;
	}

	const rows = await runQuery('SELECT id, role, status FROM users WHERE id = ? LIMIT 1', [userId]);
	return rows[0] || null;
}

async function requireAdmin(req, res) {
	try {
		const user = await getRequestUser(req);
		if(!user) {
			res.status(401).json({ success: false, message: 'Admin login required' });
			return null;
		}

		if(user.role !== 'admin' || user.status !== 'active') {
			res.status(403).json({ success: false, message: 'Admin access required' });
			return null;
		}

		return user;
	} catch (err) {
		res.status(500).json({ success: false, message: 'Database error', error: err.message });
		return null;
	}
}

// ============ AUTHENTICATION APIs ============

// Login
app.post('/api/login', (req, res) => {
	const { email, password } = req.body;
	if(!email || !password) {
		return res.status(400).json({ success: false, message: 'Email and password are required' });
	}

	const sql = `
		SELECT *,
			CASE WHEN college_email = ? THEN 1 WHEN email = ? THEN 2 ELSE 99 END AS login_match_priority
		FROM users
		WHERE college_email = ? OR email = ?
		ORDER BY login_match_priority ASC
		LIMIT 1
	`;

	db.query(sql, [email, email, email, email], (err, result) => {
		if(err) return res.status(500).json({ success: false, message: 'Database error' });

		if(result.length === 0) {
			return res.json({ success: false, message: 'User not found' });
		}

		const user = result[0];
		if(user.status === 'inactive') {
			return res.json({ success: false, message: 'Account is inactive' });
		}

		// Students must login with generated college email only.
		if(user.role === 'student') {
			if(!user.college_email) {
				return res.json({ success: false, message: 'Student college email is not assigned. Contact admin.' });
			}

			if(String(email).trim().toLowerCase() !== String(user.college_email).trim().toLowerCase()) {
				return res.json({ success: false, message: 'Students must login using college email only' });
			}
		}

		// Simple password check (use bcrypt in production)
		if(password === user.password) {
			res.json({
				success: true,
				user: {
					id: user.id,
					full_name: user.full_name,
					email: user.email,
					college_email: user.college_email,
					role: user.role
				}
			});
		} else {
			res.json({ success: false, message: 'Invalid password' });
		}
	});
});

// ============ REGISTRATION APIs ============

// Submit Student/Faculty Registration
app.post('/api/register', async (req, res) => {
	try {
		const {
			registration_type,
			full_name,
			email,
			password,
			phone,
			address,
			class_id,
			father_name,
			mother_name,
			date_of_birth,
			gender,
			blood_group,
			qualification,
			specialization,
			experience_years,
			joining_date,
			designation
		} = req.body;

		if (!registration_type || !full_name || !email || !password) {
			return res.status(400).json({ success: false, message: 'Full name, email, password, and registration type are required' });
		}

		// Check if email already exists in users or pending_registrations
		const existingUser = await runQuery('SELECT id FROM users WHERE email = ? OR college_email = ? LIMIT 1', [email, email]);
		if (existingUser.length) {
			return res.json({ success: false, message: 'Email already registered' });
		}

		const existingReg = await runQuery('SELECT id FROM pending_registrations WHERE email = ? AND status = ? LIMIT 1', [email, 'pending']);
		if (existingReg.length) {
			return res.json({ success: false, message: 'Registration already submitted. Please wait for admin approval.' });
		}

		const sql = `
			INSERT INTO pending_registrations (
				registration_type, full_name, email, password, phone, address, 
				class_id, father_name, mother_name, date_of_birth, gender, blood_group,
				qualification, specialization, experience_years, joining_date, designation, status
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
		`;

		const values = [
			registration_type,
			full_name,
			email,
			password,
			phone || null,
			address || null,
			class_id || null,
			father_name || null,
			mother_name || null,
			date_of_birth || null,
			gender || null,
			blood_group || null,
			qualification || null,
			specialization || null,
			experience_years || 0,
			joining_date || null,
			designation || null
		];

		const result = await runQuery(sql, values);
		return res.json({ success: true, id: result.insertId, message: 'Registration submitted successfully. Admin will review your details.' });
	} catch (err) {
		return sendDbError(res, err, 'Unable to process registration');
	}
});

// Check registration status by personal email
app.get('/api/registration-status', async (req, res) => {
	try {
		const email = String(req.query.email || '').trim().toLowerCase();
		if(!email) {
			return res.status(400).json({ success: false, message: 'Email is required' });
		}

		const activeUser = await runQuery('SELECT id, full_name, role, college_email, status FROM users WHERE email = ? LIMIT 1', [email]);
		if(activeUser.length) {
			const user = activeUser[0];
			return res.json({
				success: true,
				status: user.status === 'active' ? 'approved' : 'inactive',
				full_name: user.full_name,
				role: user.role,
				college_email: user.college_email || null
			});
		}

		const pending = await runQuery('SELECT status, rejection_reason FROM pending_registrations WHERE email = ? ORDER BY submitted_at DESC LIMIT 1', [email]);
		if(pending.length) {
			return res.json({
				success: true,
				status: pending[0].status,
				rejection_reason: pending[0].rejection_reason || null
			});
		}

		return res.json({ success: true, status: 'not_found' });
	} catch (err) {
		return sendDbError(res, err, 'Unable to check registration status');
	}
});

// Get Pending Registrations (Admin only)
app.get('/api/pending-registrations', async (req, res) => {
	try {
		const user = await requireAdmin(req, res);
		if (!user) return;

		const registrations = await runQuery(`
			SELECT * FROM pending_registrations 
			WHERE status = 'pending'
			ORDER BY submitted_at DESC
		`);

		res.json(registrations);
	} catch (err) {
		return sendDbError(res, err);
	}
});

// Approve Registration (Admin: creates user account)
app.post('/api/approve-registration', async (req, res) => {
	try {
		const user = await requireAdmin(req, res);
		if (!user) return;

		const { registration_id } = req.body;
		if (!registration_id) {
			return res.status(400).json({ success: false, message: 'Registration ID is required' });
		}

		const reg = await runQuery('SELECT * FROM pending_registrations WHERE id = ? LIMIT 1', [registration_id]);
		if (!reg.length) {
			return res.status(404).json({ success: false, message: 'Registration not found' });
		}

		const registration = reg[0];
		if (registration.status !== 'pending') {
			return res.json({ success: false, message: 'Registration already processed' });
		}

		// Generate college email
		let collegeEmail = generateCollegeEmail(registration.full_name);
		let counter = 1;
		while (true) {
			const existing = await runQuery('SELECT id FROM users WHERE college_email = ? LIMIT 1', [collegeEmail]);
			if (!existing.length) break;
			const parts = collegeEmail.split('@');
			collegeEmail = `${parts[0]}${counter}@coolgre.edu`;
			counter++;
		}

		// Create user account
		const insertUserSql = 'INSERT INTO users (full_name, email, college_email, password, role, phone, address, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
		const userResult = await runQuery(insertUserSql, [
			registration.full_name,
			registration.email,
			collegeEmail,
			registration.password,
			registration.registration_type,
			registration.phone,
			registration.address,
			'active'
		]);

		const userId = userResult.insertId;

		// If student, create student record
		if (registration.registration_type === 'student') {
			const studentCode = `STU${String(userId).padStart(4, '0')}`;
			await runQuery('INSERT INTO students (user_id, student_id, class_id, father_name, mother_name, date_of_birth, gender, blood_group) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [
				userId,
				studentCode,
				registration.class_id,
				registration.father_name,
				registration.mother_name,
				registration.date_of_birth,
				registration.gender,
				registration.blood_group
			]);
		}

		// If faculty, create faculty record
		if (registration.registration_type === 'faculty') {
			const facultyId = `FAC${String(userId).padStart(4, '0')}`;
			await runQuery('INSERT INTO faculty (user_id, faculty_id, qualification, specialization, experience_years, joining_date, designation) VALUES (?, ?, ?, ?, ?, ?, ?)', [
				userId,
				facultyId,
				registration.qualification,
				registration.specialization,
				registration.experience_years,
				registration.joining_date,
				registration.designation
			]);
		}

		// Update pending registration status
		await runQuery('UPDATE pending_registrations SET status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?', [
			'approved',
			user.id,
			registration_id
		]);

		res.json({ 
			success: true, 
			message: 'Registration approved successfully', 
			user_id: userId,
			college_email: collegeEmail
		});
	} catch (err) {
		return sendDbError(res, err, 'Unable to approve registration');
	}
});

// Reject Registration (Admin)
app.post('/api/reject-registration', async (req, res) => {
	try {
		const user = await requireAdmin(req, res);
		if (!user) return;

		const { registration_id, reason } = req.body;
		if (!registration_id) {
			return res.status(400).json({ success: false, message: 'Registration ID is required' });
		}

		const reg = await runQuery('SELECT * FROM pending_registrations WHERE id = ? LIMIT 1', [registration_id]);
		if (!reg.length) {
			return res.status(404).json({ success: false, message: 'Registration not found' });
		}

		const registration = reg[0];
		if (registration.status !== 'pending') {
			return res.json({ success: false, message: 'Registration already processed' });
		}

		// Update pending registration status
		await runQuery('UPDATE pending_registrations SET status = ?, reviewed_by = ?, reviewed_at = NOW(), rejection_reason = ? WHERE id = ?', [
			'rejected',
			user.id,
			reason || null,
			registration_id
		]);

		res.json({ success: true, message: 'Registration rejected successfully' });
	} catch (err) {
		return sendDbError(res, err, 'Unable to reject registration');
	}
});

// ============ USER APIs ============

app.get('/api/users', (req, res) => {
	db.query('SELECT id, full_name, email, college_email, role, phone, status, address, created_at FROM users ORDER BY id ASC', (err, result) => {
		if(err) return sendDbError(res, err);
		res.json(result);
	});
});

app.post('/api/users', async (req, res) => {
	const { full_name, email, password, role, phone, address, status, class_id, parent_details } = req.body;
	if(!full_name || !email || !password || !role) {
		return res.status(400).json({ success: false, message: 'full_name, email, password, and role are required' });
	}

	try {
		const generatedCollegeEmail = (role === 'student' || role === 'faculty') ? generateCollegeEmail(full_name) : null;
		let finalCollegeEmail = generatedCollegeEmail;
		if(finalCollegeEmail) {
			let counter = 1;
			while (true) {
				const existing = await runQuery('SELECT id FROM users WHERE college_email = ? LIMIT 1', [finalCollegeEmail]);
				if (!existing.length) break;
				const parts = generatedCollegeEmail.split('@');
				finalCollegeEmail = `${parts[0]}${counter}@coolgre.edu`;
				counter++;
			}
		}

		const insertSql = 'INSERT INTO users (full_name, email, college_email, password, role, phone, address, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
		const userResult = await runQuery(insertSql, [full_name, email, finalCollegeEmail, password, role, phone || null, address || null, status || 'active']);
		const userId = userResult.insertId;

		if(role === 'student') {
			const studentCode = `STU${String(userId).padStart(4, '0')}`;
			const parsedClassId = Number(class_id);
			const classId = Number.isFinite(parsedClassId) ? parsedClassId : null;
			const studentInsertResult = await runQuery('INSERT INTO students (user_id, student_id, class_id) VALUES (?, ?, ?)', [userId, studentCode, classId]);
			const studentRecordId = studentInsertResult.insertId;

			const responsePayload = { success: true, id: userId, student_id: studentCode, student_record_id: studentRecordId };

			const hasParentDetails = parent_details && parent_details.full_name && parent_details.email;
			if(hasParentDetails) {
				const parentEmail = String(parent_details.email).trim().toLowerCase();
				const parentName = String(parent_details.full_name).trim();
				const parentPhone = parent_details.phone || null;
				const parentPassword = parent_details.password || 'parent123';
				const relationship = parent_details.relationship || 'Parent';
				const isPrimary = parent_details.is_primary !== false;

				let parentUserId = null;
				const existingParentUser = await runQuery('SELECT id, role FROM users WHERE email = ? LIMIT 1', [parentEmail]);
				if(existingParentUser.length) {
					if(existingParentUser[0].role !== 'parent') {
						return res.status(409).json({
							success: false,
							message: 'Parent email already exists for a non-parent account. Use a different parent email.'
						});
					}
					parentUserId = existingParentUser[0].id;
					await runQuery('UPDATE users SET full_name = ?, phone = COALESCE(?, phone), status = ? WHERE id = ?', [parentName, parentPhone, 'active', parentUserId]);
				} else {
					const parentUserInsert = await runQuery(
						'INSERT INTO users (full_name, email, password, role, phone, status) VALUES (?, ?, ?, ?, ?, ?)',
						[parentName, parentEmail, parentPassword, 'parent', parentPhone, 'active']
					);
					parentUserId = parentUserInsert.insertId;
				}

				let parentRecordId = null;
				const existingParentRecord = await runQuery('SELECT id FROM parents WHERE user_id = ? LIMIT 1', [parentUserId]);
				if(existingParentRecord.length) {
					parentRecordId = existingParentRecord[0].id;
				} else {
					const parentRecordInsert = await runQuery('INSERT INTO parents (user_id) VALUES (?)', [parentUserId]);
					parentRecordId = parentRecordInsert.insertId;
				}

				const existingLink = await runQuery('SELECT id FROM parent_student WHERE parent_id = ? AND student_id = ? LIMIT 1', [parentRecordId, studentRecordId]);
				if(existingLink.length) {
					await runQuery('UPDATE parent_student SET relationship = ?, is_primary = ? WHERE id = ?', [relationship, isPrimary, existingLink[0].id]);
				} else {
					await runQuery('INSERT INTO parent_student (parent_id, student_id, relationship, is_primary) VALUES (?, ?, ?, ?)', [parentRecordId, studentRecordId, relationship, isPrimary]);
				}

				responsePayload.parent_linked = true;
				responsePayload.parent_user_id = parentUserId;
				responsePayload.parent_id = parentRecordId;
			}

			return res.json(responsePayload);
		}

		if(role === 'faculty') {
			const facultyId = `FAC${String(userId).padStart(4, '0')}`;
			await runQuery('INSERT INTO faculty (user_id, faculty_id) VALUES (?, ?)', [userId, facultyId]);
			return res.json({ success: true, id: userId, faculty_id: facultyId });
		}

		if(role === 'parent') {
			await runQuery('INSERT INTO parents (user_id) VALUES (?)', [userId]);
			return res.json({ success: true, id: userId });
		}

		return res.json({ success: true, id: userId });
	} catch (err) {
		return sendDbError(res, err, 'Unable to create user');
	}
});

app.put('/api/users/:id', (req, res) => {
	const { id } = req.params;
	const { full_name, email, password, role, phone, address, status } = req.body;
	const updates = ['full_name = ?', 'email = ?', 'role = ?', 'phone = ?', 'address = ?', 'status = ?'];
	const values = [full_name, email, role, phone || null, address || null, status || 'active'];

	if(password) {
		updates.splice(2, 0, 'password = ?');
		values.splice(2, 0, password);
	}

	values.push(id);
	db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values, (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

app.delete('/api/users/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM users WHERE id = ?', [id], (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

// ============ STUDENT APIs ============

// Get all students
app.get('/api/students', (req, res) => {
	const sql = `
		SELECT s.*, c.class_name, c.section, c.academic_year, u.full_name, u.email, u.phone 
		FROM students s 
		LEFT JOIN classes c ON s.class_id = c.id
		JOIN users u ON s.user_id = u.id
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

// Add student
app.post('/api/students', async (req, res) => {
	const {
		full_name,
		email,
		password,
		phone,
		address,
		student_id,
		class_id,
		class_name,
		roll_number,
		father_name,
		mother_name,
		date_of_birth,
		admission_date
	} = req.body;

	const parsedClassId = Number(class_id ?? class_name);
	const classId = Number.isFinite(parsedClassId) ? parsedClassId : null;
    
	// First insert into users table
	const userSql = 'INSERT INTO users (full_name, email, password, role, phone, address) VALUES (?, ?, ?, ?, ?, ?)';
	db.query(userSql, [full_name, email, password, 'student', phone, address], (err, userResult) => {
		if(err) return res.status(500).json({ error: err });
        
		const userId = userResult.insertId;
        
		// Then insert into students table
			const studentSql = 'INSERT INTO students (user_id, student_id, class_id, roll_number, father_name, mother_name, date_of_birth, admission_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
			db.query(studentSql, [userId, student_id, classId, roll_number, father_name, mother_name, date_of_birth, admission_date], (err2, result) => {
			if(err2) return res.status(500).json({ error: err2 });
			res.json({ success: true, message: 'Student added successfully' });
		});
	});
});

// Delete student
app.delete('/api/students/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM users WHERE id = ?', [id], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json({ success: true });
	});
});

// ============ FACULTY APIs ============

const getFacultyHandler = (req, res) => {
	const sql = `
		SELECT f.*, f.faculty_id AS teacher_id, u.full_name, u.email, u.phone 
		FROM faculty f 
		JOIN users u ON f.user_id = u.id
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
};

app.get('/api/faculty', getFacultyHandler);
app.get('/api/teachers', getFacultyHandler);

const createFacultyHandler = (req, res) => {
	const { full_name, email, password, phone, address, faculty_id, teacher_id, qualification, specialization, joining_date } = req.body;
	const resolvedFacultyId = faculty_id || teacher_id;

	if(!resolvedFacultyId) {
		return res.status(400).json({ success: false, message: 'faculty_id is required' });
	}
    
	const userSql = 'INSERT INTO users (full_name, email, password, role, phone, address) VALUES (?, ?, ?, ?, ?, ?)';
	db.query(userSql, [full_name, email, password, 'faculty', phone, address], (err, userResult) => {
		if(err) return res.status(500).json({ error: err });
        
		const userId = userResult.insertId;
		const facultySql = 'INSERT INTO faculty (user_id, faculty_id, qualification, specialization, joining_date) VALUES (?, ?, ?, ?, ?)';
		db.query(facultySql, [userId, resolvedFacultyId, qualification, specialization, joining_date], (err2, result) => {
			if(err2) return res.status(500).json({ error: err2 });
			res.json({ success: true });
		});
	});
};

app.post('/api/faculty', createFacultyHandler);
app.post('/api/teachers', createFacultyHandler);

// ============ CLASSES APIs ============

app.get('/api/classes', (req, res) => {
	const sql = `
		SELECT 
			c.id,
			c.class_name,
			c.section,
			c.academic_year,
			c.faculty_id,
			c.room_number,
			c.capacity,
			f.faculty_id AS teacher_code,
			u.full_name AS teacher_name,
			COUNT(s.id) AS student_count
		FROM classes c
		LEFT JOIN faculty f ON c.faculty_id = f.id
		LEFT JOIN users u ON f.user_id = u.id
		LEFT JOIN students s ON s.class_id = c.id
		GROUP BY c.id, c.class_name, c.section, c.academic_year, c.faculty_id, c.room_number, c.capacity, f.faculty_id, u.full_name
		ORDER BY c.id ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return sendDbError(res, err);
		res.json(result);
	});
});

app.post('/api/classes', (req, res) => {
	const { class_name, section, academic_year, faculty_id, room_number, capacity } = req.body;
	if(!class_name) {
		return res.status(400).json({ success: false, message: 'class_name is required' });
	}

	const sql = 'INSERT INTO classes (class_name, section, academic_year, faculty_id, room_number, capacity) VALUES (?, ?, ?, ?, ?, ?)';
	db.query(sql, [class_name, section || null, academic_year || null, faculty_id || null, room_number || null, capacity || 40], (err, result) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true, id: result.insertId });
	});
});

app.put('/api/classes/:id', (req, res) => {
	const { id } = req.params;
	const { class_name, section, academic_year, faculty_id, room_number, capacity } = req.body;
	const sql = 'UPDATE classes SET class_name = ?, section = ?, academic_year = ?, faculty_id = ?, room_number = ?, capacity = ? WHERE id = ?';
	db.query(sql, [class_name, section || null, academic_year || null, faculty_id || null, room_number || null, capacity || 40, id], (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

app.delete('/api/classes/:id', (req, res) => {
	const { id } = req.params;
	const classId = Number(id);
	if(!Number.isFinite(classId)) {
		return res.status(400).json({ success: false, message: 'Invalid class id' });
	}

	const cleanupQueries = [
		['UPDATE students SET class_id = NULL WHERE class_id = ?', [classId]],
		['UPDATE subjects SET class_id = NULL WHERE class_id = ?', [classId]],
		['UPDATE timetable SET class_id = NULL WHERE class_id = ?', [classId]],
		['UPDATE attendance SET class_id = NULL WHERE class_id = ?', [classId]],
		['UPDATE exam_schedules SET class_id = NULL WHERE class_id = ?', [classId]],
		['UPDATE fee_structures SET class_id = NULL WHERE class_id = ?', [classId]],
		['UPDATE announcements SET class_id = NULL WHERE class_id = ?', [classId]]
	];

	const runCleanup = (index = 0) => {
		if(index >= cleanupQueries.length) {
			db.query('DELETE FROM classes WHERE id = ?', [classId], (deleteErr, result) => {
				if(deleteErr) return sendDbError(res, deleteErr, 'Unable to delete class');
				if(!result.affectedRows) {
					return res.status(404).json({ success: false, message: 'Class not found' });
				}
				res.json({ success: true });
			});
			return;
		}

		const [sql, values] = cleanupQueries[index];
		db.query(sql, values, (cleanupErr) => {
			if(cleanupErr) return sendDbError(res, cleanupErr, 'Unable to clean dependent class records');
			runCleanup(index + 1);
		});
	};

	runCleanup();
});

app.get('/api/parents', (req, res) => {
	const sql = `
		SELECT p.*, u.full_name, u.email, u.phone
		FROM parents p
		JOIN users u ON p.user_id = u.id
		ORDER BY p.id ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.get('/api/parent-students', (req, res) => {
	const sql = `
		SELECT ps.*, ps.student_id AS student_row_id, p.user_id AS parent_user_id, pu.full_name AS parent_name, pu.email AS parent_email, s.student_id AS student_code, s.roll_number, c.class_name, u.full_name AS student_name
		FROM parent_student ps
		JOIN parents p ON ps.parent_id = p.id
		JOIN users pu ON p.user_id = pu.id
		JOIN students s ON ps.student_id = s.id
		LEFT JOIN classes c ON s.class_id = c.id
		JOIN users u ON s.user_id = u.id
		ORDER BY ps.id ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.post('/api/parent-students', (req, res) => {
	const { parent_id, student_id, relationship, is_primary } = req.body;
	if(!parent_id || !student_id) {
		return res.status(400).json({ success: false, message: 'parent_id and student_id are required' });
	}

	db.query('SELECT id FROM parent_student WHERE parent_id = ? AND student_id = ? LIMIT 1', [parent_id, student_id], (findErr, existing) => {
		if(findErr) return sendDbError(res, findErr, 'Unable to validate parent-student link');

		if(existing.length) {
			const updateSql = 'UPDATE parent_student SET relationship = ?, is_primary = ? WHERE id = ?';
			db.query(updateSql, [relationship || 'Parent', is_primary ? 1 : 0, existing[0].id], (updateErr) => {
				if(updateErr) return sendDbError(res, updateErr, 'Unable to update parent-student link');
				res.json({ success: true, id: existing[0].id, updated: true });
			});
			return;
		}

		const insertSql = 'INSERT INTO parent_student (parent_id, student_id, relationship, is_primary) VALUES (?, ?, ?, ?)';
		db.query(insertSql, [parent_id, student_id, relationship || 'Parent', is_primary ? 1 : 0], (insertErr, result) => {
			if(insertErr) return sendDbError(res, insertErr, 'Unable to create parent-student link');
			res.json({ success: true, id: result.insertId, created: true });
		});
	});
});

app.delete('/api/parent-students/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM parent_student WHERE id = ?', [id], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to remove parent-student link');
		if(!result.affectedRows) {
			return res.status(404).json({ success: false, message: 'Link not found' });
		}
		res.json({ success: true });
	});
});

app.get('/api/subjects', (req, res) => {
	const sql = `
		SELECT subj.*, subj.faculty_id AS assigned_faculty_id, c.class_name, c.section, f.faculty_id AS faculty_code, u.full_name AS faculty_name
		FROM subjects subj
		LEFT JOIN classes c ON subj.class_id = c.id
		LEFT JOIN faculty f ON subj.faculty_id = f.id
		LEFT JOIN users u ON f.user_id = u.id
		ORDER BY subj.id ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.post('/api/subjects', (req, res) => {
	const { subject_name, subject_code, class_id, faculty_id, credits, is_elective } = req.body;
	if(!subject_name) {
		return res.status(400).json({ success: false, message: 'subject_name is required' });
	}

	const sql = 'INSERT INTO subjects (subject_name, subject_code, class_id, faculty_id, credits, is_elective) VALUES (?, ?, ?, ?, ?, ?)';
	db.query(sql, [subject_name, subject_code || null, class_id || null, faculty_id || null, credits || 1, is_elective ? 1 : 0], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to create subject');
		res.json({ success: true, id: result.insertId });
	});
});

app.put('/api/subjects/:id', (req, res) => {
	const { id } = req.params;
	const { subject_name, subject_code, class_id, faculty_id, credits, is_elective } = req.body;
	if(!subject_name) {
		return res.status(400).json({ success: false, message: 'subject_name is required' });
	}

	const sql = 'UPDATE subjects SET subject_name = ?, subject_code = ?, class_id = ?, faculty_id = ?, credits = ?, is_elective = ? WHERE id = ?';
	db.query(sql, [subject_name, subject_code || null, class_id || null, faculty_id || null, credits || 1, is_elective ? 1 : 0, id], (err) => {
		if(err) return sendDbError(res, err, 'Unable to update subject');
		res.json({ success: true });
	});
});

app.delete('/api/subjects/:id', (req, res) => {
	const { id } = req.params;
	const subjectId = Number(id);
	if(!Number.isFinite(subjectId)) {
		return res.status(400).json({ success: false, message: 'Invalid subject id' });
	}

	const cleanupQueries = [
		['UPDATE course_registrations SET subject_id = NULL WHERE subject_id = ?', [subjectId]],
		['UPDATE timetable SET subject_id = NULL WHERE subject_id = ?', [subjectId]],
		['UPDATE attendance SET subject_id = NULL WHERE subject_id = ?', [subjectId]],
		['UPDATE assignments SET subject_id = NULL WHERE subject_id = ?', [subjectId]],
		['UPDATE grades SET subject_id = NULL WHERE subject_id = ?', [subjectId]],
		['UPDATE exam_schedules SET subject_id = NULL WHERE subject_id = ?', [subjectId]]
	];

	const runCleanup = (index) => {
		if(index >= cleanupQueries.length) {
			return db.query('DELETE FROM subjects WHERE id = ?', [subjectId], (err, result) => {
				if(err) return sendDbError(res, err, 'Unable to delete subject');
				if(!result.affectedRows) {
					return res.status(404).json({ success: false, message: 'Subject not found' });
				}
				res.json({ success: true });
			});
		}

		const [query, values] = cleanupQueries[index];
		db.query(query, values, (err) => {
			if(err) return sendDbError(res, err, 'Unable to remove subject dependencies');
			runCleanup(index + 1);
		});
	};

	runCleanup(0);
});

app.get('/api/course-registrations', async (req, res) => {
	const requestUser = await getRequestUser(req);
	if(!requestUser) {
		return res.status(401).json({ success: false, message: 'Login required' });
	}
	if(requestUser.status !== 'active') {
		return res.status(403).json({ success: false, message: 'Active account required' });
	}

	const { student_id } = req.query;
	let whereClause = '';
	let values = [];

	if(requestUser.role === 'admin') {
		if(student_id) {
			whereClause = 'WHERE cr.student_id = ?';
			values = [student_id];
		}
	} else if(requestUser.role === 'student') {
		const studentRows = await runQuery('SELECT id FROM students WHERE user_id = ? LIMIT 1', [requestUser.id]);
		if(!studentRows.length) {
			return res.status(404).json({ success: false, message: 'Student profile not found' });
		}
		whereClause = 'WHERE cr.student_id = ?';
		values = [studentRows[0].id];
	} else {
		return res.status(403).json({ success: false, message: 'Access denied' });
	}

	const sql = `
		SELECT cr.*, s.student_id AS student_code, u.full_name AS student_name, subj.subject_code, subj.subject_name, subj.credits
		FROM course_registrations cr
		LEFT JOIN students s ON cr.student_id = s.id
		LEFT JOIN users u ON s.user_id = u.id
		LEFT JOIN subjects subj ON cr.subject_id = subj.id
		${whereClause}
		ORDER BY cr.id ASC
	`;

	db.query(sql, values, (err, result) => {
		if(err) return sendDbError(res, err);
		res.json(result);
	});
});

app.post('/api/course-registrations', async (req, res) => {
	const requestUser = await getRequestUser(req);
	if(!requestUser) {
		return res.status(401).json({ success: false, message: 'Login required' });
	}
	if(requestUser.status !== 'active') {
		return res.status(403).json({ success: false, message: 'Active account required' });
	}

	const { student_id, subject_id, registration_date, status, semester } = req.body;
	if(!subject_id) {
		return res.status(400).json({ success: false, message: 'subject_id is required' });
	}

	let effectiveStudentId = student_id;
	if(requestUser.role === 'student') {
		const studentRows = await runQuery('SELECT id FROM students WHERE user_id = ? LIMIT 1', [requestUser.id]);
		if(!studentRows.length) {
			return res.status(404).json({ success: false, message: 'Student profile not found' });
		}
		effectiveStudentId = studentRows[0].id;
	} else if(requestUser.role !== 'admin') {
		return res.status(403).json({ success: false, message: 'Access denied' });
	}

	if(!effectiveStudentId) {
		return res.status(400).json({ success: false, message: 'student_id is required' });
	}

	const studentRows = await runQuery('SELECT id, class_id FROM students WHERE id = ? LIMIT 1', [effectiveStudentId]);
	if(!studentRows.length) {
		return res.status(404).json({ success: false, message: 'Student not found' });
	}

	const subjectRows = await runQuery('SELECT id, class_id, is_elective FROM subjects WHERE id = ? LIMIT 1', [subject_id]);
	if(!subjectRows.length) {
		return res.status(404).json({ success: false, message: 'Subject not found' });
	}

	if(studentRows[0].class_id && subjectRows[0].class_id && String(studentRows[0].class_id) !== String(subjectRows[0].class_id)) {
		return res.status(400).json({ success: false, message: 'Subject does not belong to the selected student class' });
	}

	if(requestUser.role === 'student' && Number(subjectRows[0].is_elective) !== 1) {
		return res.status(400).json({ success: false, message: 'Students can request elective subjects only' });
	}

	if(requestUser.role === 'student') {
		const existingElectiveRows = await runQuery(
			`SELECT cr.id, cr.subject_id
			 FROM course_registrations cr
			 JOIN subjects subj ON cr.subject_id = subj.id
			 WHERE cr.student_id = ? AND subj.is_elective = 1
			 ORDER BY cr.id ASC`,
			[effectiveStudentId]
		);

		if(existingElectiveRows.length) {
			const existing = existingElectiveRows[0];
			if(String(existing.subject_id) === String(subject_id)) {
				return res.status(409).json({ success: false, message: 'This elective is already selected' });
			}

			db.query(
				'UPDATE course_registrations SET subject_id = ?, registration_date = ?, status = ?, semester = ? WHERE id = ?',
				[subject_id, registration_date || new Date().toISOString().slice(0, 10), 'approved', semester || null, existing.id],
				(err) => {
					if(err) return sendDbError(res, err);
					res.json({ success: true, id: existing.id, updated: true });
				}
			);
			return;
		}
	}

	db.query('SELECT id FROM course_registrations WHERE student_id = ? AND subject_id = ?', [effectiveStudentId, subject_id], (findErr, existing) => {
		if(findErr) return sendDbError(res, findErr);
		if(existing.length) {
			return res.status(409).json({ success: false, message: 'Registration already exists' });
		}

		const requestStatus = requestUser.role === 'admin' ? (status || 'approved') : 'approved';
		const sql = 'INSERT INTO course_registrations (student_id, subject_id, registration_date, status, semester) VALUES (?, ?, ?, ?, ?)';
		db.query(sql, [effectiveStudentId, subject_id, registration_date || new Date().toISOString().slice(0, 10), requestStatus, semester || null], (err, result) => {
			if(err) return sendDbError(res, err);
			res.json({ success: true, id: result.insertId });
		});
	});
});

app.put('/api/course-registrations/:id', async (req, res) => {
	const adminUser = await requireAdmin(req, res);
	if(!adminUser) return;

	const { id } = req.params;
	const { status, semester } = req.body;
	db.query('UPDATE course_registrations SET status = ?, semester = ? WHERE id = ?', [status || 'pending', semester || null, id], (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

app.delete('/api/course-registrations/:id', async (req, res) => {
	const adminUser = await requireAdmin(req, res);
	if(!adminUser) return;

	const { id } = req.params;
	db.query('DELETE FROM course_registrations WHERE id = ?', [id], (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

app.get('/api/exam-schedules', (req, res) => {
	const sql = `
		SELECT es.*, c.class_name, c.section, subj.subject_name
		FROM exam_schedules es
		LEFT JOIN classes c ON es.class_id = c.id
		LEFT JOIN subjects subj ON es.subject_id = subj.id
		ORDER BY es.exam_date ASC, es.start_time ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return sendDbError(res, err);
		res.json(result);
	});
});

app.post('/api/exam-schedules', (req, res) => {
	const { exam_name, class_id, subject_id, exam_date, start_time, end_time, room_number, total_marks } = req.body;
	if(!exam_name || !class_id || !exam_date) {
		return res.status(400).json({ success: false, message: 'exam_name, class_id, and exam_date are required' });
	}

	const sql = 'INSERT INTO exam_schedules (exam_name, class_id, subject_id, exam_date, start_time, end_time, room_number, total_marks) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
	db.query(sql, [exam_name, class_id, subject_id || null, exam_date, start_time || null, end_time || null, room_number || null, total_marks || null], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to create exam schedule');
		res.json({ success: true, id: result.insertId });
	});
});

app.put('/api/exam-schedules/:id', (req, res) => {
	const { id } = req.params;
	const { exam_name, class_id, subject_id, exam_date, start_time, end_time, room_number, total_marks } = req.body;
	if(!exam_name || !class_id || !exam_date) {
		return res.status(400).json({ success: false, message: 'exam_name, class_id, and exam_date are required' });
	}

	const sql = 'UPDATE exam_schedules SET exam_name = ?, class_id = ?, subject_id = ?, exam_date = ?, start_time = ?, end_time = ?, room_number = ?, total_marks = ? WHERE id = ?';
	db.query(sql, [exam_name, class_id, subject_id || null, exam_date, start_time || null, end_time || null, room_number || null, total_marks || null, id], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to update exam schedule');
		if(!result.affectedRows) {
			return res.status(404).json({ success: false, message: 'Exam schedule not found' });
		}
		res.json({ success: true });
	});
});

app.delete('/api/exam-schedules/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM exam_schedules WHERE id = ?', [id], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to delete exam schedule');
		if(!result.affectedRows) {
			return res.status(404).json({ success: false, message: 'Exam schedule not found' });
		}
		res.json({ success: true });
	});
});

app.get('/api/timetable', (req, res) => {
	const sql = `
		SELECT t.*, c.class_name, subj.subject_name, f.faculty_id AS faculty_code, u.full_name AS faculty_name
		FROM timetable t
		LEFT JOIN classes c ON t.class_id = c.id
		LEFT JOIN subjects subj ON t.subject_id = subj.id
		LEFT JOIN faculty f ON t.faculty_id = f.id
		LEFT JOIN users u ON f.user_id = u.id
		ORDER BY t.id ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.post('/api/timetable', (req, res) => {
	const { class_id, subject_id, faculty_id, day_of_week, start_time, end_time, room_number } = req.body;
	if(!class_id || !day_of_week || !start_time || !end_time) {
		return res.status(400).json({ success: false, message: 'class_id, day_of_week, start_time, and end_time are required' });
	}

	const sql = 'INSERT INTO timetable (class_id, subject_id, faculty_id, day_of_week, start_time, end_time, room_number) VALUES (?, ?, ?, ?, ?, ?, ?)';
	db.query(sql, [class_id, subject_id || null, faculty_id || null, day_of_week, start_time, end_time, room_number || null], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to create timetable entry');
		res.json({ success: true, id: result.insertId });
	});
});

app.put('/api/timetable/:id', (req, res) => {
	const { id } = req.params;
	const { class_id, subject_id, faculty_id, day_of_week, start_time, end_time, room_number } = req.body;
	if(!class_id || !day_of_week || !start_time || !end_time) {
		return res.status(400).json({ success: false, message: 'class_id, day_of_week, start_time, and end_time are required' });
	}

	const sql = 'UPDATE timetable SET class_id = ?, subject_id = ?, faculty_id = ?, day_of_week = ?, start_time = ?, end_time = ?, room_number = ? WHERE id = ?';
	db.query(sql, [class_id, subject_id || null, faculty_id || null, day_of_week, start_time, end_time, room_number || null, id], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to update timetable entry');
		if(!result.affectedRows) {
			return res.status(404).json({ success: false, message: 'Timetable entry not found' });
		}
		res.json({ success: true });
	});
});

app.delete('/api/timetable/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM timetable WHERE id = ?', [id], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to delete timetable entry');
		if(!result.affectedRows) {
			return res.status(404).json({ success: false, message: 'Timetable entry not found' });
		}
		res.json({ success: true });
	});
});

app.get('/api/announcements', (req, res) => {
	const sql = `
		SELECT a.*, u.full_name AS created_by_name
		FROM announcements a
		LEFT JOIN users u ON a.created_by = u.id
		ORDER BY a.created_at DESC
	`;
	db.query(sql, (err, result) => {
		if(err) return sendDbError(res, err);
		res.json(result);
	});
});

app.get('/api/messages', (req, res) => {
	const { parent_user_id, sender_id, receiver_id } = req.query;
	const filters = [];
	const values = [];

	if (parent_user_id) {
		filters.push('(msg.sender_id = ? OR msg.receiver_id = ?)');
		values.push(parent_user_id, parent_user_id);
	}
	if (sender_id) {
		filters.push('msg.sender_id = ?');
		values.push(sender_id);
	}
	if (receiver_id) {
		filters.push('msg.receiver_id = ?');
		values.push(receiver_id);
	}

	const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
	const sql = `
		SELECT msg.*, su.full_name AS sender_name, ru.full_name AS receiver_name
		FROM messages msg
		LEFT JOIN users su ON msg.sender_id = su.id
		LEFT JOIN users ru ON msg.receiver_id = ru.id
		${whereClause}
		ORDER BY msg.sent_at DESC
	`;
	db.query(sql, values, (err, result) => {
		if (err) return sendDbError(res, err);
		res.json(result);
	});
});

app.post('/api/messages', (req, res) => {
	const { sender_id, receiver_id, subject, message, attachment_url } = req.body;
	if (!sender_id || !receiver_id || !subject || !message) {
		return res.status(400).json({ success: false, message: 'sender_id, receiver_id, subject, and message are required' });
	}

	const sql = 'INSERT INTO messages (sender_id, receiver_id, subject, message, attachment_url) VALUES (?, ?, ?, ?, ?)';
	db.query(sql, [sender_id, receiver_id, subject, message, attachment_url || null], (err, result) => {
		if (err) return sendDbError(res, err);
		res.json({ success: true, id: result.insertId });
	});
});

app.post('/api/announcements', (req, res) => {
	const { title, content, target_role, class_id, created_by, expiry_date, is_active } = req.body;
	if(!title) {
		return res.status(400).json({ success: false, message: 'title is required' });
	}

	const normalizedTarget = roleMap[target_role] || 'all';
	const sql = 'INSERT INTO announcements (title, content, target_role, class_id, created_by, expiry_date, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)';
	db.query(sql, [title, content || null, normalizedTarget, class_id || null, created_by || null, expiry_date || null, is_active !== false], (err, result) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true, id: result.insertId });
	});
});

app.put('/api/announcements/:id', (req, res) => {
	const { id } = req.params;
	const { title, content, target_role, class_id, expiry_date, is_active } = req.body;
	const normalizedTarget = roleMap[target_role] || 'all';
	const sql = 'UPDATE announcements SET title = ?, content = ?, target_role = ?, class_id = ?, expiry_date = ?, is_active = ? WHERE id = ?';
	db.query(sql, [title, content || null, normalizedTarget, class_id || null, expiry_date || null, is_active !== false, id], (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

app.delete('/api/announcements/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM announcements WHERE id = ?', [id], (err) => {
		if(err) return sendDbError(res, err);
		res.json({ success: true });
	});
});

app.post('/api/assignments', async (req, res) => {
	const { subject_id, faculty_id, title, description, due_date, total_marks, attachment_url } = req.body;
	if(!subject_id || !title) {
		return res.status(400).json({ success: false, message: 'subject_id and title are required' });
	}

	const numericSubjectId = Number(subject_id);
	const numericFacultyId = Number(faculty_id);
	const numericMarks = Number(total_marks);

	if(!Number.isFinite(numericSubjectId)) {
		return res.status(400).json({ success: false, message: 'subject_id must be a valid number' });
	}

	try {
		const subjectRows = await runQuery('SELECT id, faculty_id FROM subjects WHERE id = ? LIMIT 1', [numericSubjectId]);
		if(!subjectRows.length) {
			return res.status(404).json({ success: false, message: 'Subject not found' });
		}

		if(Number.isFinite(numericFacultyId) && subjectRows[0].faculty_id && String(subjectRows[0].faculty_id) !== String(numericFacultyId)) {
			return res.status(400).json({ success: false, message: 'You can only post assignments for your assigned subjects' });
		}

		const sql = 'INSERT INTO assignments (subject_id, faculty_id, title, description, due_date, total_marks, attachment_url) VALUES (?, ?, ?, ?, ?, ?, ?)';
		db.query(
			sql,
			[
				numericSubjectId,
				Number.isFinite(numericFacultyId) ? numericFacultyId : (subjectRows[0].faculty_id || null),
				title,
				description || null,
				due_date || null,
				Number.isFinite(numericMarks) ? numericMarks : null,
				attachment_url || null
			],
			(err, result) => {
				if(err) return sendDbError(res, err, 'Unable to create assignment');
				res.json({ success: true, id: result.insertId });
			}
		);
	} catch (error) {
		return sendDbError(res, error, 'Unable to create assignment');
	}
});

app.get('/api/assignments', (req, res) => {
	const classId = Number(req.query.class_id);
	const sql = `
		SELECT a.*, subj.subject_name, subj.class_id, f.faculty_id
		FROM assignments a
		LEFT JOIN subjects subj ON a.subject_id = subj.id
		LEFT JOIN faculty f ON a.faculty_id = f.id
		${Number.isFinite(classId) ? 'WHERE subj.class_id = ? OR subj.class_id IS NULL' : ''}
		ORDER BY a.created_at DESC
	`;
	const values = Number.isFinite(classId) ? [classId] : [];
	db.query(sql, values, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.put('/api/assignments/:id', async (req, res) => {
	const { id } = req.params;
	const { subject_id, faculty_id, title, description, due_date, total_marks, attachment_url } = req.body;
	if(!subject_id || !title) {
		return res.status(400).json({ success: false, message: 'subject_id and title are required' });
	}

	const numericAssignmentId = Number(id);
	const numericSubjectId = Number(subject_id);
	const numericFacultyId = Number(faculty_id);
	const numericMarks = Number(total_marks);

	if(!Number.isFinite(numericAssignmentId) || !Number.isFinite(numericSubjectId)) {
		return res.status(400).json({ success: false, message: 'id and subject_id must be valid numbers' });
	}

	try {
		const subjectRows = await runQuery('SELECT id, faculty_id FROM subjects WHERE id = ? LIMIT 1', [numericSubjectId]);
		if(!subjectRows.length) {
			return res.status(404).json({ success: false, message: 'Subject not found' });
		}

		if(Number.isFinite(numericFacultyId) && subjectRows[0].faculty_id && String(subjectRows[0].faculty_id) !== String(numericFacultyId)) {
			return res.status(400).json({ success: false, message: 'You can only update assignments for your assigned subjects' });
		}

		const sql = 'UPDATE assignments SET subject_id = ?, faculty_id = ?, title = ?, description = ?, due_date = ?, total_marks = ?, attachment_url = ? WHERE id = ?';
		db.query(
			sql,
			[
				numericSubjectId,
				Number.isFinite(numericFacultyId) ? numericFacultyId : (subjectRows[0].faculty_id || null),
				title,
				description || null,
				due_date || null,
				Number.isFinite(numericMarks) ? numericMarks : null,
				attachment_url || null,
				numericAssignmentId
			],
			(err, result) => {
				if(err) return sendDbError(res, err, 'Unable to update assignment');
				if(!result.affectedRows) {
					return res.status(404).json({ success: false, message: 'Assignment not found' });
				}
				res.json({ success: true });
			}
		);
	} catch (error) {
		return sendDbError(res, error, 'Unable to update assignment');
	}
});

app.post('/api/assignments/upload-pdf', (req, res) => {
	const { fileName, contentBase64 } = req.body || {};
	if(!fileName || !contentBase64) {
		return res.status(400).json({ success: false, message: 'fileName and contentBase64 are required' });
	}

	const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
	if(!safeName.toLowerCase().endsWith('.pdf')) {
		return res.status(400).json({ success: false, message: 'Only PDF files are allowed' });
	}

	let base64Payload = String(contentBase64);
	const dataUrlPrefix = 'base64,';
	const prefixIndex = base64Payload.indexOf(dataUrlPrefix);
	if(prefixIndex >= 0) {
		base64Payload = base64Payload.slice(prefixIndex + dataUrlPrefix.length);
	}

	let buffer;
	try {
		buffer = Buffer.from(base64Payload, 'base64');
	} catch (err) {
		return res.status(400).json({ success: false, message: 'Invalid base64 payload' });
	}

	if(buffer.length < 5 || buffer.toString('utf8', 0, 4) !== '%PDF') {
		return res.status(400).json({ success: false, message: 'Invalid PDF content' });
	}

	const storedName = `${Date.now()}_${safeName}`;
	const storedPath = path.join(assignmentUploadsDir, storedName);

	fs.writeFile(storedPath, buffer, (err) => {
		if(err) return sendDbError(res, err, 'Unable to store PDF file');
		res.json({ success: true, url: `/uploads/assignments/${storedName}`, fileName: storedName });
	});
});

app.get('/api/submissions', (req, res) => {
	const sql = `
		SELECT s.*, a.title AS assignment_title, u.full_name AS student_name
		FROM submissions s
		LEFT JOIN assignments a ON s.assignment_id = a.id
		LEFT JOIN students st ON s.student_id = st.id
		LEFT JOIN users u ON st.user_id = u.id
		ORDER BY s.submitted_at DESC
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.post('/api/submissions/upload-pdf', (req, res) => {
	const { fileName, contentBase64 } = req.body || {};
	if(!fileName || !contentBase64) {
		return res.status(400).json({ success: false, message: 'fileName and contentBase64 are required' });
	}

	const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
	if(!safeName.toLowerCase().endsWith('.pdf')) {
		return res.status(400).json({ success: false, message: 'Only PDF files are allowed' });
	}

	let base64Payload = String(contentBase64);
	const dataUrlPrefix = 'base64,';
	const prefixIndex = base64Payload.indexOf(dataUrlPrefix);
	if(prefixIndex >= 0) {
		base64Payload = base64Payload.slice(prefixIndex + dataUrlPrefix.length);
	}

	let buffer;
	try {
		buffer = Buffer.from(base64Payload, 'base64');
	} catch (err) {
		return res.status(400).json({ success: false, message: 'Invalid base64 payload' });
	}

	if(buffer.length < 5 || buffer.toString('utf8', 0, 4) !== '%PDF') {
		return res.status(400).json({ success: false, message: 'Invalid PDF content' });
	}

	const storedName = `${Date.now()}_${safeName}`;
	const storedPath = path.join(submissionUploadsDir, storedName);

	fs.writeFile(storedPath, buffer, (err) => {
		if(err) return sendDbError(res, err, 'Unable to store PDF file');
		res.json({ success: true, url: `/uploads/submissions/${storedName}`, fileName: storedName });
	});
});

app.post('/api/submissions', (req, res) => {
	const { assignment_id, student_id, submission_text, attachment_url } = req.body;
	if (!assignment_id || !student_id) {
		return res.status(400).json({ error: 'assignment_id and student_id are required' });
	}

	db.query('SELECT id FROM submissions WHERE assignment_id = ? AND student_id = ? LIMIT 1', [assignment_id, student_id], (findErr, rows) => {
		if (findErr) return res.status(500).json({ error: findErr });
		if (rows.length) {
			db.query(
				'UPDATE submissions SET submission_text = ?, attachment_url = ?, submitted_at = NOW(), marks_obtained = NULL, feedback = NULL WHERE id = ?',
				[submission_text || null, attachment_url || null, rows[0].id],
				(updateErr) => {
					if (updateErr) return res.status(500).json({ error: updateErr });
					res.json({ success: true, updated: true, id: rows[0].id });
				}
			);
			return;
		}

		db.query(
			'INSERT INTO submissions (assignment_id, student_id, submission_text, attachment_url, submitted_at, marks_obtained, feedback) VALUES (?, ?, ?, ?, NOW(), NULL, NULL)',
			[assignment_id, student_id, submission_text || null, attachment_url || null],
			(insertErr, result) => {
				if (insertErr) return res.status(500).json({ error: insertErr });
				res.json({ success: true, inserted: true, insertId: result.insertId });
			}
		);
	});
});

// ============ ATTENDANCE APIs ============

app.get('/api/attendance', (req, res) => {
	const sql = `
		SELECT
			a.id AS attendance_id,
			a.student_id AS student_row_id,
			a.class_id,
			a.subject_id,
			a.date AS attendance_date,
			a.status,
			a.remarks,
			a.periods_taken,
			a.marked_by,
			s.student_id AS student_code,
			c.class_name,
			subj.subject_name,
			u.full_name AS student_name
		FROM attendance a 
		JOIN students s ON a.student_id = s.id 
		LEFT JOIN classes c ON a.class_id = c.id
		LEFT JOIN subjects subj ON a.subject_id = subj.id
		JOIN users u ON s.user_id = u.id
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.post('/api/attendance', (req, res) => {
	const { student_id, class_id, subject_id, date, status, remarks, marked_by, periods_taken } = req.body;
	const safePeriodsTaken = Number(periods_taken) > 0 ? Number(periods_taken) : 1;
	const sql = 'INSERT INTO attendance (student_id, class_id, subject_id, date, status, remarks, periods_taken, marked_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
	db.query(sql, [student_id, class_id, subject_id || null, date, status, remarks, safePeriodsTaken, marked_by || null], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json({ success: true });
	});
});

// ============ GRADES APIs ============

app.get('/api/grades', (req, res) => {
	const sql = `
		SELECT g.*, g.student_id AS student_row_id, s.student_id AS student_code, subj.subject_name, u.full_name as student_name 
		FROM grades g 
		JOIN students s ON g.student_id = s.id 
		LEFT JOIN subjects subj ON g.subject_id = subj.id
		JOIN users u ON s.user_id = u.id
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.post('/api/grades', (req, res) => {
	const { student_id, subject_id, exam_type, marks_obtained, total_marks, grade, exam_date, remarks, entered_by } = req.body;
	const marks = Number(marks_obtained);
	const total = Number(total_marks);
	const percentage = total > 0 && Number.isFinite(marks) ? ((marks / total) * 100).toFixed(2) : null;
	const sql = 'INSERT INTO grades (student_id, subject_id, exam_type, marks_obtained, total_marks, percentage, grade, exam_date, remarks, entered_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
	db.query(sql, [student_id, subject_id || null, exam_type, marks_obtained, total_marks, percentage, grade, exam_date, remarks || null, entered_by || null], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json({ success: true });
	});
});

// ============ FEES APIs ============

app.get('/api/fees', (req, res) => {
	const sql = `
		SELECT f.*, s.student_id, u.full_name as student_name, c.class_name, c.section 
		FROM fees f 
		JOIN students s ON f.student_id = s.id 
		JOIN users u ON s.user_id = u.id
		LEFT JOIN classes c ON s.class_id = c.id
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.get('/api/fee-structures', (req, res) => {
	const sql = `
		SELECT fs.*, c.class_name, c.section
		FROM fee_structures fs
		LEFT JOIN classes c ON fs.class_id = c.id
		ORDER BY c.class_name ASC, fs.fee_type ASC
	`;
	db.query(sql, (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json(result);
	});
});

app.get('/api/student-fees', (req, res) => {
	const { student_id, class_id } = req.query;
	if(!student_id && !class_id) {
		return res.status(400).json({ error: 'student_id or class_id is required' });
	}

	const loadStudentSql = student_id
		? `SELECT s.id, s.class_id, u.full_name AS student_name FROM students s JOIN users u ON s.user_id = u.id WHERE s.id = ? LIMIT 1`
		: `SELECT NULL AS id, c.id AS class_id, NULL AS student_name FROM classes c WHERE c.id = ? LIMIT 1`;
	const lookupValue = student_id || class_id;

	db.query(loadStudentSql, [lookupValue], (studentErr, studentRows) => {
		if(studentErr) return res.status(500).json({ error: studentErr });
		if(!studentRows.length) return res.json([]);

		const resolvedClassId = studentRows[0].class_id;
		const actualStudentId = studentRows[0].id;

		const structuresSql = `
			SELECT fs.id, fs.class_id, fs.fee_type, fs.amount, fs.academic_year, fs.due_date, c.class_name, c.section
			FROM fee_structures fs
			LEFT JOIN classes c ON fs.class_id = c.id
			WHERE fs.class_id = ?
			ORDER BY fs.fee_type ASC
		`;

		const feesSql = actualStudentId
			? `SELECT id, student_id, fee_type, amount, due_date, paid_date, status, payment_method, transaction_id, receipt_url, late_fee FROM fees WHERE student_id = ?`
			: `SELECT NULL AS id, NULL AS student_id, NULL AS fee_type, NULL AS amount, NULL AS due_date, NULL AS paid_date, NULL AS status, NULL AS payment_method, NULL AS transaction_id, NULL AS receipt_url, NULL AS late_fee WHERE 1 = 0`;

		Promise.all([
			new Promise((resolve, reject) => db.query(structuresSql, [resolvedClassId], (err, rows) => err ? reject(err) : resolve(rows))),
			new Promise((resolve, reject) => db.query(feesSql, [actualStudentId], (err, rows) => err ? reject(err) : resolve(rows)))
		]).then(([structures, fees]) => {
			const paidMap = new Map();
			fees.forEach((fee) => {
				paidMap.set(String(fee.fee_type || '').toLowerCase(), fee);
			});

			const missingStructures = structures.filter((structure) => !paidMap.has(String(structure.fee_type || '').toLowerCase()));
			if(missingStructures.length && actualStudentId) {
				const inserts = missingStructures.map((structure) => new Promise((resolve, reject) => {
					db.query(
						'INSERT INTO fees (student_id, fee_type, amount, due_date, status, late_fee) VALUES (?, ?, ?, ?, ?, ?)',
						[actualStudentId, structure.fee_type, structure.amount, structure.due_date || null, 'pending', 0],
						(err, result) => err ? reject(err) : resolve({ id: result.insertId, ...structure, student_id: actualStudentId, status: 'pending', paid_date: null, payment_method: null, transaction_id: null, receipt_url: null, late_fee: 0, source: 'generated' })
					);
				}));

				Promise.all(inserts).then((createdRows) => {
					const refreshedFees = [...fees, ...createdRows];
					const refreshedMap = new Map();
					refreshedFees.forEach((fee) => refreshedMap.set(String(fee.fee_type || '').toLowerCase(), fee));
					const merged = structures.map((structure) => {
						const match = refreshedMap.get(String(structure.fee_type || '').toLowerCase());
						return match
							? { ...structure, ...match, student_name: studentRows[0].student_name, status: match.status || 'pending', source: match.source || 'payment' }
							: { ...structure, student_id: actualStudentId || null, paid_date: null, status: 'pending', payment_method: null, transaction_id: null, receipt_url: null, late_fee: 0, student_name: studentRows[0].student_name, source: 'structure' };
					});

					const paidExtras = refreshedFees.filter((fee) => !structures.some((structure) => String(structure.fee_type || '').toLowerCase() === String(fee.fee_type || '').toLowerCase()));
					res.json([...merged, ...paidExtras.map((fee) => ({ ...fee, student_name: studentRows[0].student_name, source: fee.source || 'payment' }))]);
				}).catch((err) => res.status(500).json({ error: err }));
				return;
			}

			const merged = structures.map((structure) => {
				const match = paidMap.get(String(structure.fee_type || '').toLowerCase());
				return match
					? { ...structure, ...match, student_name: studentRows[0].student_name, status: match.status || 'pending', source: match.source || 'payment' }
					: { ...structure, student_id: actualStudentId || null, paid_date: null, status: 'pending', payment_method: null, transaction_id: null, receipt_url: null, late_fee: 0, student_name: studentRows[0].student_name, source: 'structure' };
			});

			const paidExtras = fees.filter((fee) => !paidMap.has(String(fee.fee_type || '').toLowerCase()));
			res.json([...merged, ...paidExtras.map((fee) => ({ ...fee, student_name: studentRows[0].student_name, source: 'payment' }))]);
		}).catch((err) => res.status(500).json({ error: err }));
	});
});

app.post('/api/fee-structures', (req, res) => {
	const { class_id, fee_type, amount, academic_year, due_date } = req.body;
	if (!class_id || !fee_type || amount === undefined) {
		return res.status(400).json({ error: 'class_id, fee_type, and amount are required' });
	}

	const sql = 'INSERT INTO fee_structures (class_id, fee_type, amount, academic_year, due_date) VALUES (?, ?, ?, ?, ?)';
	db.query(sql, [class_id, fee_type, amount, academic_year || null, due_date || null], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		res.json({ success: true, id: result.insertId });
	});
});

app.put('/api/fee-structures/:id', (req, res) => {
	const { id } = req.params;
	const { class_id, fee_type, amount, academic_year, due_date } = req.body;
	if (!class_id || !fee_type || amount === undefined) {
		return res.status(400).json({ error: 'class_id, fee_type, and amount are required' });
	}

	const sql = 'UPDATE fee_structures SET class_id = ?, fee_type = ?, amount = ?, academic_year = ?, due_date = ? WHERE id = ?';
	db.query(sql, [class_id, fee_type, amount, academic_year || null, due_date || null, id], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		if(!result.affectedRows) return res.status(404).json({ success: false, message: 'Fee structure not found' });
		res.json({ success: true });
	});
});

app.delete('/api/fee-structures/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM fee_structures WHERE id = ?', [id], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		if(!result.affectedRows) return res.status(404).json({ success: false, message: 'Fee structure not found' });
		res.json({ success: true });
	});
});

app.put('/api/fees/:id/pay', (req, res) => {
	const { id } = req.params;
	const { paid_date, payment_method, transaction_id, student_id, fee_type, amount, due_date } = req.body;
	const sql = 'UPDATE fees SET status = "paid", paid_date = ?, payment_method = ?, transaction_id = ? WHERE id = ?';
	db.query(sql, [paid_date, payment_method, transaction_id || null, id], (err, result) => {
		if(err) return res.status(500).json({ error: err });
		if(result.affectedRows) {
			return res.json({ success: true, updated: true });
		}

		if(!student_id || !fee_type) {
			return res.status(404).json({ success: false, message: 'Fee record not found' });
		}

		db.query(
			'INSERT INTO fees (student_id, fee_type, amount, due_date, paid_date, status, payment_method, transaction_id, late_fee) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
			[student_id, fee_type, amount || 0, due_date || null, paid_date || null, 'paid', payment_method || null, transaction_id || null, 0],
			(insertErr, insertResult) => {
				if(insertErr) return res.status(500).json({ error: insertErr });
				res.json({ success: true, inserted: true, id: insertResult.insertId });
			}
		);
	});
});

// ============ BACKUP APIs ============

app.get('/api/backups', (req, res) => {
	const sql = `
		SELECT id, backup_type, file_name, file_size, backup_date, created_by
		FROM backup_logs
		ORDER BY backup_date DESC, id DESC
	`;
	db.query(sql, (err, rows) => {
		if(err) return sendDbError(res, err, 'Unable to load backups');
		const backups = rows.map((item) => ({
			id: item.id,
			name: item.file_name,
			type: item.backup_type,
			size: item.file_size || 'N/A',
			date: item.backup_date
		}));
		res.json(backups);
	});
});

app.post('/api/backups', async (req, res) => {
	const { backup_type, created_by } = req.body;
	const normalizedType = (backup_type || 'full').toString().toLowerCase();
	const safeType = normalizedType.replace(/[^a-z0-9_-]/g, '_');
	const stamp = new Date().toISOString().replace(/[:.]/g, '-');
	const fileName = `${safeType}_backup_${stamp}.sql`;

	try {
		const tablesResult = await runQuery(`
			SELECT table_name AS tableName
			FROM information_schema.tables
			WHERE table_schema = DATABASE()
			ORDER BY table_name ASC
		`);

		const includedTables = tablesResult
			.map((row) => row.tableName)
			.filter((name) => {
				if(safeType === 'full') return true;
				if(safeType.includes('students')) return name === 'students' || name === 'users';
				if(safeType.includes('grades')) return name === 'grades' || name === 'students' || name === 'users';
				if(safeType.includes('fees')) return name === 'fees' || name === 'students' || name === 'users';
				if(safeType.includes('attendance')) return name === 'attendance' || name === 'students' || name === 'users';
				return true;
			});

		let totalRows = 0;
		for(const tableName of includedTables) {
			const countRows = await runQuery(`SELECT COUNT(*) AS count FROM ${tableName}`);
			totalRows += Number(countRows[0].count) || 0;
		}

		const estimatedSize = `${Math.max(1, Math.ceil(totalRows / 10))} KB`;
		await runQuery(
			'INSERT INTO backup_logs (backup_type, file_name, file_size, created_by) VALUES (?, ?, ?, ?)',
			[safeType, fileName, estimatedSize, created_by || null]
		);

		res.json({ success: true, name: fileName, size: estimatedSize });
	} catch (err) {
		return sendDbError(res, err, 'Unable to create backup');
	}
});

app.get('/api/backups/:id/download', async (req, res) => {
	const backupId = Number(req.params.id);
	if(!Number.isFinite(backupId)) {
		return res.status(400).json({ success: false, message: 'Invalid backup id' });
	}

	try {
		const rows = await runQuery('SELECT * FROM backup_logs WHERE id = ? LIMIT 1', [backupId]);
		if(!rows.length) {
			return res.status(404).json({ success: false, message: 'Backup not found' });
		}

		const backup = rows[0];
		const content = [
			'-- Coolgre Academic System Backup',
			`-- Backup ID: ${backup.id}`,
			`-- Type: ${backup.backup_type}`,
			`-- Created At: ${backup.backup_date}`,
			`-- Estimated Size: ${backup.file_size || 'N/A'}`,
			'--',
			'-- This file is a generated backup manifest from the application layer.',
			'-- Use server-side DB tooling for full binary backup/restore if needed.'
		].join('\n');

		res.setHeader('Content-Type', 'application/sql');
		res.setHeader('Content-Disposition', `attachment; filename="${backup.file_name || `backup_${backup.id}.sql`}"`);
		res.send(content);
	} catch (err) {
		return sendDbError(res, err, 'Unable to download backup');
	}
});

app.delete('/api/backups/:id', (req, res) => {
	const { id } = req.params;
	db.query('DELETE FROM backup_logs WHERE id = ?', [id], (err, result) => {
		if(err) return sendDbError(res, err, 'Unable to delete backup');
		if(!result.affectedRows) {
			return res.status(404).json({ success: false, message: 'Backup not found' });
		}
		res.json({ success: true });
	});
});

app.post('/api/backups/restore', async (req, res) => {
	const { file_name, requested_by } = req.body;
	if(!file_name || typeof file_name !== 'string') {
		return res.status(400).json({ success: false, message: 'file_name is required' });
	}

	try {
		const backups = await runQuery('SELECT id, file_name, backup_type, backup_date FROM backup_logs WHERE file_name = ? ORDER BY id DESC LIMIT 1', [file_name]);
		if(!backups.length) {
			return res.status(404).json({ success: false, message: 'Backup file not found in history. Please download and import manually if it is external.' });
		}

		const backup = backups[0];
		const counts = await Promise.all([
			runQuery('SELECT COUNT(*) AS count FROM users'),
			runQuery('SELECT COUNT(*) AS count FROM students'),
			runQuery('SELECT COUNT(*) AS count FROM classes')
		]);

		const snapshot = {
			users: Number(counts[0][0].count) || 0,
			students: Number(counts[1][0].count) || 0,
			classes: Number(counts[2][0].count) || 0
		};

		res.json({
			success: true,
			message: `Restore request accepted for ${backup.file_name}`,
			restored_from: {
				id: backup.id,
				file_name: backup.file_name,
				backup_type: backup.backup_type,
				backup_date: backup.backup_date
			},
			requested_by: requested_by || null,
			post_restore_snapshot: snapshot
		});
	} catch (err) {
		return sendDbError(res, err, 'Unable to process restore request');
	}
});

// ============ DASHBOARD STATS ============

app.get('/api/dashboard/stats', (req, res) => {
	const queries = {
		totalStudents: 'SELECT COUNT(*) as count FROM students',
		totalTeachers: 'SELECT COUNT(*) as count FROM faculty',
		totalClasses: 'SELECT COUNT(*) as count FROM classes',
		totalParents: 'SELECT COUNT(*) as count FROM parents',
		presentToday: 'SELECT COUNT(*) as count FROM attendance WHERE date = CURDATE() AND status = "present"',
		pendingFees: 'SELECT SUM(amount) as total FROM fees WHERE status = "pending"'
	};
    
	Promise.all(Object.values(queries).map(sql => {
		return new Promise((resolve, reject) => {
			db.query(sql, (err, result) => {
				if(err) reject(err);
				else resolve(result[0].count || result[0].total || 0);
			});
		});
	})).then(results => {
		res.json({
			totalStudents: results[0],
			totalTeachers: results[1],
			totalClasses: results[2],
			totalParents: results[3],
			presentToday: results[4],
			pendingFees: results[5] || 0
		});
	}).catch((err) => {
		res.status(500).json({ success: false, message: 'Dashboard stats failed', error: err.message });
	});
});

async function startServer() {
	try {
		await ensureAttendancePeriodsColumn();
		await ensureCollegeEmailColumn();
		await ensurePendingRegistrationsTable();
		app.listen(PORT, () => {
			console.log('🚀 Server running on http://localhost:5000');
		});
	} catch (err) {
		console.error('Failed to initialize required schema updates:', err.message);
		process.exit(1);
	}
}

startServer();
