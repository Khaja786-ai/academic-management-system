require('dotenv').config();
const mysql = require('mysql2');

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

const facultySeed = [
  {
    full_name: 'Dr. Amit Sharma',
    email: 'amit.sharma@coolgre.edu',
    password: 'faculty123',
    phone: '9999999902',
    faculty_id: 'FAC001',
    qualification: 'Ph.D. Computer Science',
    specialization: 'AI & Machine Learning',
    joining_date: '2020-06-01',
    designation: 'Professor'
  },
  {
    full_name: 'Prof. Priya Patel',
    email: 'priya.patel@coolgre.edu',
    password: 'faculty123',
    phone: '9999999903',
    faculty_id: 'FAC002',
    qualification: 'M.Tech CSE',
    specialization: 'Data Structures',
    joining_date: '2021-07-15',
    designation: 'Associate Professor'
  },
  {
    full_name: 'Dr. Kiran Rao',
    email: 'kiran.rao@coolgre.edu',
    password: 'faculty123',
    phone: '9999999906',
    faculty_id: 'FAC003',
    qualification: 'Ph.D. Electronics',
    specialization: 'VLSI Design',
    joining_date: '2018-08-10',
    designation: 'Professor'
  },
  {
    full_name: 'Prof. Meera Nair',
    email: 'meera.nair@coolgre.edu',
    password: 'faculty123',
    phone: '9999999907',
    faculty_id: 'FAC004',
    qualification: 'M.Tech Mechanical',
    specialization: 'Thermal Engineering',
    joining_date: '2019-09-01',
    designation: 'Professor'
  },
  {
    full_name: 'Dr. Arjun Iyer',
    email: 'arjun.iyer@coolgre.edu',
    password: 'faculty123',
    phone: '9999999908',
    faculty_id: 'FAC005',
    qualification: 'Ph.D. Mathematics',
    specialization: 'Applied Maths',
    joining_date: '2015-01-10',
    designation: 'Senior Professor'
  }
];

function runQuery(sql, values = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, values, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

async function upsertFacultyProfile(seed) {
  await runQuery(
    `INSERT INTO users (full_name, email, password, role, phone, status)
     VALUES (?, ?, ?, 'faculty', ?, 'active')
     ON DUPLICATE KEY UPDATE
       full_name = VALUES(full_name),
       password = VALUES(password),
       phone = VALUES(phone),
       status = 'active'`,
    [seed.full_name, seed.email, seed.password, seed.phone]
  );

  const users = await runQuery('SELECT id FROM users WHERE email = ? LIMIT 1', [seed.email]);
  if (!users.length) {
    throw new Error(`Unable to find user row for ${seed.email}`);
  }
  const userId = users[0].id;

  await runQuery(
    `INSERT INTO faculty (user_id, faculty_id, qualification, specialization, joining_date, designation)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       qualification = VALUES(qualification),
       specialization = VALUES(specialization),
       joining_date = VALUES(joining_date),
       designation = VALUES(designation)`,
    [
      userId,
      seed.faculty_id,
      seed.qualification,
      seed.specialization,
      seed.joining_date,
      seed.designation
    ]
  );
}

async function assignTeachersToClasses() {
  const faculty = await runQuery('SELECT id FROM faculty ORDER BY id ASC');
  const classes = await runQuery('SELECT id FROM classes ORDER BY id ASC');

  if (!faculty.length || !classes.length) {
    return;
  }

  for (let index = 0; index < classes.length; index += 1) {
    const classId = classes[index].id;
    const facultyId = faculty[index % faculty.length].id;
    await runQuery('UPDATE classes SET faculty_id = ? WHERE id = ?', [facultyId, classId]);
  }
}

async function main() {
  try {
    for (const seed of facultySeed) {
      await upsertFacultyProfile(seed);
    }

    await assignTeachersToClasses();

    const rows = await runQuery(`
      SELECT c.id, c.class_name, c.section, c.academic_year, f.faculty_id AS teacher_code, u.full_name AS teacher_name
      FROM classes c
      LEFT JOIN faculty f ON c.faculty_id = f.id
      LEFT JOIN users u ON f.user_id = u.id
      ORDER BY c.id ASC
    `);

    console.log('CLASS_TEACHERS_FIXED');
    console.log(JSON.stringify(rows, null, 2));
    db.end();
  } catch (error) {
    console.error('FIX_FAILED:', error.message);
    db.end();
    process.exit(1);
  }
}

main();
