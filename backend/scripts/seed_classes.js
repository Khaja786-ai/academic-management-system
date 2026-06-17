require('dotenv').config();
const mysql = require('mysql2');

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

const insertSql = `
INSERT INTO classes (class_name, section, academic_year, faculty_id, room_number, capacity) VALUES
('Computer Science Engineering','A','2024-2025',NULL,'CS Lab 1',60),
('Computer Science Engineering','B','2024-2025',NULL,'CS Lab 2',60),
('Electronics Engineering','A','2024-2025',NULL,'EC Lab 1',50),
('Mechanical Engineering','A','2024-2025',NULL,'ME Lab 1',55),
('Information Technology','A','2024-2025',NULL,'IT Lab 1',60)
`;

db.query('DELETE FROM classes', (deleteErr) => {
  if (deleteErr) {
    console.error('DELETE_FAILED:', deleteErr.message);
    process.exit(1);
  }

  db.query(insertSql, (insertErr) => {
    if (insertErr) {
      console.error('INSERT_FAILED:', insertErr.message);
      process.exit(1);
    }

    db.query('SELECT id, class_name, section, academic_year FROM classes ORDER BY id ASC', (verifyErr, rows) => {
      if (verifyErr) {
        console.error('VERIFY_FAILED:', verifyErr.message);
        process.exit(1);
      }

      console.log('CLASSES_OK');
      console.log(JSON.stringify(rows, null, 2));
      db.end();
    });
  });
});
