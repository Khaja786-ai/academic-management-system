# SEPM (School Education & Personnel Management) - Complete Reference Guide

## 📋 System Overview

SEPM is a comprehensive school management system with role-based access control supporting **Admin**, **Faculty**, **Student**, and **Parent** portals. The system manages classes, timetables, fees, exams, announcements, attendance, grades, and student-parent linking.

---

## 🏗️ System Architecture

### Frontend Stack
- **Tech**: HTML5 + Vanilla JavaScript (ES6) + CSS3
- **API Base**: `http://localhost:5000`
- **Session Storage**: LocalStorage (`user` object with id, full_name, email, role, college_email)
- **Sidebar**: Minified navigation with direct `<a>` tags for responsive design

### Backend Stack
- **Framework**: Node.js + Express.js
- **Database**: MySQL
- **API Pattern**: RESTful JSON endpoints
- **Authentication**: Role-based access control (checked on frontend & backend)

### Database Tables
| Table | Purpose |
|-------|---------|
| `users` | Store user accounts (admin, faculty, student, parent) with login credentials |
| `classes` | Class management with teacher assignment and capacity |
| `subjects` | Subject definitions for different classes |
| `timetable` | Weekly schedule entries (class, subject, faculty, day, time, room) |
| `exam_schedules` | Exam metadata (date, time, room, marks) |
| `announcements` | Role-targeted announcements with expiry dates |
| `parent_students` | Link parents to students with relationship type |
| `fee_structures` | Fee types by class and year |
| `student_fees` | Student fee records with payment status |
| `attendance` | Daily attendance tracking per student |
| `grades` | Exam grades and marks |
| `student_subjects` | Subject assignments to students by semester |

---

## 🔐 Authentication & Authorization

### LocalStorage User Object
```javascript
{
  id: 1,
  full_name: "John Admin",
  email: "admin@example.com",
  role: "admin", // admin|faculty|student|parent
  college_email: "admin001@college.edu", // Generated on registration approval
  status: "active" // active|inactive
}
```

### Role-Based Access
- **Admin**: All pages, full CRUD on all entities
- **Faculty**: Dashboard, timetable, announcements, attendance, grades, reports
- **Student**: Dashboard, announcements, attendance, grades, exam schedule, fee status, profile
- **Parent**: Announcements, attendance, exam schedule, fee status, grades, contact-teacher, payment

### Access Control Pattern
```javascript
const user = JSON.parse(localStorage.getItem('user'));
if(!user || user.role !== 'admin') {
  location.href = '../index.html'; // Redirect non-admin
}
```

---

## 🛠️ CRUD Operations Pattern

### Standard Data Loading Pattern
```javascript
// Parallel loading with error handling
const [data1, data2] = await Promise.all([
  fetch(api + '/api/endpoint1').then(r => r.json()),
  fetch(api + '/api/endpoint2').then(r => r.json())
]);

// Handle both array and wrapped responses
const items = Array.isArray(data1) ? data1 : (data1.value || []);
```

### Add Operation (POST)
```javascript
const payload = { field1: value1, field2: value2 };
const response = await fetch(api + '/api/endpoint', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
});
const result = await response.json();
if(result.success) {
  loadData(); // Refresh table
  clearForm();
}
```

### Edit Operation (PUT)
```javascript
const response = await fetch(api + '/api/endpoint/' + itemId, {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
});
```

### Delete Operation (DELETE)
```javascript
if(!confirm('Confirm delete?')) return;
const response = await fetch(api + '/api/endpoint/' + itemId, {
  method: 'DELETE'
});
if(response.ok) loadData();
```

---

## 📡 API Endpoints Reference

### Users (`/api/users`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/users` | List all users | - |
| GET | `/api/users/:id` | Get user details | - |
| POST | `/api/users` | Create user | {full_name, email, password, phone, role} |
| PUT | `/api/users/:id` | Update user profile | {full_name, email, phone, address} |
| DELETE | `/api/users/:id` | Delete user | - |

### Classes (`/api/classes`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/classes` | List all classes | - |
| POST | `/api/classes` | Create class | {class_name, section, academic_year, faculty_id, room_number, capacity} |
| PUT | `/api/classes/:id` | Update class | {class_name, section, faculty_id, capacity} |
| DELETE | `/api/classes/:id` | Delete class | - |

### Timetable (`/api/timetable`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/timetable` | List schedule entries | - |
| POST | `/api/timetable` | Add schedule | {class_id, subject_id, faculty_id, day_of_week, start_time, end_time, room_number} |
| PUT | `/api/timetable/:id` | Update schedule | {class_id, subject_id, faculty_id, day_of_week, start_time, end_time} |
| DELETE | `/api/timetable/:id` | Remove schedule | - |

### Exams (`/api/exam-schedules`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/exam-schedules` | List exams | - |
| POST | `/api/exam-schedules` | Create exam | {exam_name, class_id, subject_id, exam_date, start_time, end_time, room, total_marks} |
| PUT | `/api/exam-schedules/:id` | Update exam | - |
| DELETE | `/api/exam-schedules/:id` | Delete exam | - |

### Announcements (`/api/announcements`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/announcements` | List announcements | - |
| POST | `/api/announcements` | Post announcement | {title, content, target_role, expiry_date, is_active} |
| PUT | `/api/announcements/:id` | Update announcement | {title, content, target_role, is_active} |
| DELETE | `/api/announcements/:id` | Delete announcement | - |

### Parent Linking (`/api/parent-students`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/parent-students` | List parent-student links | - |
| POST | `/api/parent-students` | Link parent & student | {parent_id, student_id, relationship, is_primary} |
| DELETE | `/api/parent-students/:id` | Unlink | - |

### Fees (`/api/fee-structures`, `/api/fees`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/fee-structures` | List fee types | - |
| POST | `/api/fee-structures` | Create fee type | {class_id, fee_type, amount, academic_year, due_date} |
| PUT | `/api/fee-structures/:id` | Update fee type | {class_id, fee_type, amount} |
| DELETE | `/api/fee-structures/:id` | Delete fee type | - |
| GET | `/api/fees` | List student fees | - |
| PUT | `/api/fees/:id/pay` | Mark fee paid | {payment_method, transaction_id} |

### Subject Assignment (`/api/student-subjects`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/student-subjects` | List assignments | - |
| POST | `/api/student-subjects` | Assign subject | {student_id, class_id, subject_id, semester, status} |
| PUT | `/api/student-subjects/:id` | Update assignment | {subject_id, semester, status} |
| DELETE | `/api/student-subjects/:id` | Remove assignment | - |

### Registrations (`/api/registrations`)
| Method | Endpoint | Purpose | Payload |
|--------|----------|---------|---------|
| GET | `/api/registrations` | List pending registrations | - |
| POST | `/api/registrations/approve/:id` | Approve registration (generates college email) | - |
| POST | `/api/registrations/reject/:id` | Reject registration | {reason} |

### Dropdown Data
| Endpoint | Returns |
|----------|---------|
| `/api/students` | [{id, full_name, class_id, ...}] |
| `/api/faculty` | [{id, full_name, email, ...}] |
| `/api/subjects` | [{id, subject_name, subject_code, class_id, ...}] |
| `/api/parents` | [{id, full_name, email, ...}] |
| `/api/attendance` | [{student_id, date, status, ...}] |
| `/api/grades` | [{student_id, subject_id, marks, percentage, ...}] |

---

## 📝 Admin Pages Implementation

### Users Page (`frontend/admin/users.html`)
**Features**: View all users with filtering by role/status and search
- **Dropdowns**: Role filter, Status filter
- **Search**: By name, email, college email
- **Display**: Table with user details, no edit/delete (display-only)

### Classes Page (`frontend/admin/classes.html`)
**Features**: Full CRUD for classes
- **Form**: class_name, section, academic_year, faculty_id (dropdown), room_number, capacity
- **Actions**: Add, Edit, Delete
- **Table**: Shows class info + student count

### Timetable Page (`frontend/admin/timetable.html`)
**Features**: Add & delete timetable entries
- **Dropdowns**: class_id, subject_id, faculty_id (auto-loaded)
- **Select**: day_of_week (Monday-Saturday)
- **Inputs**: start_time, end_time (time picker), room_number
- **Actions**: Add, Delete

### Exams Page (`frontend/admin/exams.html`)
**Features**: View exam schedules with search
- **Search**: By exam name, class, subject
- **Display**: Exam details including date, time, room, total marks

### Fees Page (`frontend/admin/fees.html`)
**Features**: Manage fee structures & mark payments
- **Panel 1**: Add/Delete fee structures
- **Panel 2**: View student fees, mark as paid with payment method

### Announcements Page (`frontend/admin/announcements.html`)
**Features**: Full CRUD for announcements
- **Form**: title, target_role (All/Student/Faculty/Parent/Admin), content, expiry_date, is_active
- **Actions**: Add, Edit, Delete
- **Display**: Created by, creation date

### Parent Linking Page (`frontend/admin/parent-linking.html`)
**Features**: Link parents to students
- **Dropdowns**: parent_id, student_id
- **Inputs**: relationship, is_primary toggle
- **Actions**: Link/Update, Delete

### Reports Page (`frontend/admin/reports.html`)
**Features**: Dashboard with statistics
- **Stats**: Total Attendance, Total Grades, Fee Pending, Fee Paid (4 cards)
- **Tables**: Latest Grades (15 rows), Latest Attendance (15 rows)
- **Data**: Aggregated from /api/attendance, /api/grades, /api/fees

### Student Subjects Page (`frontend/admin/student-subjects.html`)
**Features**: Assign subjects to students
- **Dropdowns**: student_id, subject_id (filtered by class)
- **Inputs**: semester, status (approved/pending/rejected)
- **Actions**: Add, Delete
- **Display**: Student, Class, Subject, Semester, Status

### Profile Page (`frontend/profile.html`)
**Features**: Users can edit own profile
- **Editable**: full_name, email, phone, address
- **Read-only**: role, status, college_email
- **Action**: Save (PUT /api/users/:id)

---

## 🎨 CSS & Styling

### Sidebar Navigation
- **Structure**: Min-width 280px, fixed position on left
- **Links**: Direct `<a>` tags styled with hover/active states
- **Active State**: `.active` class with blue background (#2563EB)
- **Colors**: White background, blue text on active, gray on hover

### Form Components
- **Grid Layout**: `display: grid; grid-template-columns: 1fr 1fr ...`
- **Inputs**: Consistent 8px padding, 1px #ddd border, 4px border-radius
- **Buttons**: 10px 20px padding, 4px border-radius, #2563EB background
- **Messages**: Red for errors, green for success, 4.5s auto-clear

### Tables
- **Border Collapse**: Collapse for 1px borders
- **Header**: #f0f0f0 background with 12px padding
- **Rows**: Alternating styles, 12px padding per cell
- **Status Badges**: Color-coded (green/yellow/red)

### Responsive Design
- **Mobile**: Sidebar collapses, single-column layout
- **Tablet**: Two-column grid for forms
- **Desktop**: Multi-column grid, side-by-side panels

---

## 🔄 Data Flow & State Management

### Page Loading Sequence
1. **Check Auth**: Verify user in localStorage
2. **Load Dropdowns**: Fetch faculty, subjects, classes (parallel)
3. **Load Data**: Fetch main endpoint data
4. **Render Table**: Display records with inline edit/delete
5. **Bind Events**: Attach change listeners to form fields

### Form State Tracking
```javascript
let editId = null; // null for new, ID for edit mode

if(editId) {
  // PUT request to update
  fetch(api + '/api/endpoint/' + editId, { method: 'PUT', ... })
} else {
  // POST request to create
  fetch(api + '/api/endpoint', { method: 'POST', ... })
}
```

### Error Handling Pattern
```javascript
try {
  const data = await fetch(api + '/api/endpoint').then(r => r.json());
  // Process data
} catch(e) {
  show('err', 'Failed to load: ' + e.message);
}
```

### Message Display
```javascript
function show(type, message) {
  const elem = document.getElementById('msg');
  elem.innerText = message;
  elem.style.color = type === 'err' ? 'red' : 'green';
  setTimeout(() => { elem.innerText = ''; }, 4500);
}
```

---

## 🚀 Deployment & Setup

### Backend Setup
```bash
cd backend
npm install
npm start # Runs on http://localhost:5000
```

### Frontend
- No build step required (vanilla JS)
- Open `frontend/index.html` in browser
- Ensure backend is running before testing

### Database
- MySQL database with predefined schema
- Run `database.sql` to initialize tables
- Update connection string in `backend/db.js` if needed

### Script Management
**refresh_frontend.ps1** regenerates role-based template pages
- **Protected Pages** (won't be overwritten):
  - users, registrations, exams, classes, timetable
  - fees, reports, announcements, parent-linking, student-subjects
- **Auto-Regenerated**: dashboard, backup, other template pages

---

## 🐛 Common Issues & Solutions

### Issue: Two Dashboards on Student Subjects Click
**Cause**: Old sidebar markup conflicting with new minified structure
**Solution**: Ensure student-subjects.html uses minified sidebar (direct `<a>` tags, not `<ul><li>`)

### Issue: Dashboard Not Showing Data
**Cause**: API endpoints returning wrapped responses {value: [...]} vs bare arrays
**Solution**: Always use defensive check: `Array.isArray(d) ? d : (d.value || [])`

### Issue: Forms Not Submitting
**Cause**: Missing required fields or incorrect payload structure
**Solution**: Validate required fields before submit, check browser console (F12) for fetch errors

### Issue: Dropdown Not Filtering
**Cause**: Class ID mismatch between student and subject
**Solution**: Ensure both use same ID type (integer), filter subjects by class_id before rendering

### Issue: Styles Not Applying
**Cause**: Sidebar structure mismatch (old `.sidebar-menu > li > a` vs new `.sidebar > a`)
**Solution**: Update CSS selectors to match HTML structure, hard refresh (Ctrl+F5)

---

## 📊 Database Query Examples

### Get All Students in a Class
```sql
SELECT s.* FROM users s 
JOIN classes c ON s.class_id = c.id 
WHERE c.id = ? AND s.role = 'student'
```

### Get Class Timetable for a Day
```sql
SELECT t.*, s.subject_name, f.full_name 
FROM timetable t
JOIN subjects s ON t.subject_id = s.id
JOIN users f ON t.faculty_id = f.id
WHERE t.class_id = ? AND t.day_of_week = ?
```

### Calculate Student Fees Due
```sql
SELECT f.*, SUM(f.amount) as total_due 
FROM student_fees f
WHERE f.student_id = ? AND f.status = 'pending'
GROUP BY f.student_id
```

---

## 🔑 Key Implementation Details

1. **College Email Generation**: Auto-generated on registration approval with pattern `{firstname}{id}@college.edu`
2. **Transaction IDs**: Auto-generated for fees as `TXN-{timestamp}`
3. **Status Colors**: 
   - Green (#D1FAE5) = Approved
   - Yellow (#FEF08A) = Pending  
   - Red (#FCA5A5) = Rejected
4. **Date Format**: ISO 8601 (YYYY-MM-DD) for API, browser date picker for input
5. **Time Format**: HH:MM (24-hour) for timetable, browser time picker for input

---

## 📞 Support & Maintenance

### Backup Location
Generated by `backup.html` → Download from admin panel

### Logs
Check browser console (F12) for JavaScript errors
Check backend console for API errors

### Performance Tips
- Use parallel Promise.all() for multiple API calls
- Limit table rows displayed (e.g., max 15 for reports)
- Minify inline JavaScript for faster loading
- Cache dropdown data to reduce API calls

---

**Last Updated**: April 14, 2026
**Version**: 2.5 (Includes Student Subjects CRUD)
**System Status**: ✅ All 10 Admin Pages Fully Functional
