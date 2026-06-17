require('dotenv').config();
const mysql = require('mysql2');

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

const subjectsSql = `
INSERT INTO subjects (subject_name, subject_code, class_id, faculty_id, is_elective, credits) VALUES
('Programming for Problem Solving', 'CS101', 1, 6, FALSE, 4)
`;

function runQuery(sql, values = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, values, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

async function main() {
  try {
    await runQuery('DELETE FROM subjects');
    await runQuery(subjectsSql);
    const rows = await runQuery(`
      SELECT subj.id, subj.subject_name, subj.subject_code, subj.class_id, c.class_name, f.faculty_id AS faculty_code
      FROM subjects subj
      LEFT JOIN classes c ON subj.class_id = c.id
      LEFT JOIN faculty f ON subj.faculty_id = f.id
      ORDER BY subj.id ASC
    `);
    console.log('SUBJECTS_OK');
    console.log(JSON.stringify(rows, null, 2));
    db.end();
  } catch (error) {
    console.error('SEED_FAILED:', error.message);
    db.end();
    process.exit(1);
  }
}

main();
