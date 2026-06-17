$root = "c:\Users\dandu\OneDrive\Desktop\SEPM\frontend"

function Get-Label([string]$name) {
  return ((($name -replace '-', ' ') -split ' ') | ForEach-Object { if ($_.Length -gt 0) { $_.Substring(0,1).ToUpper() + $_.Substring(1) } }) -join ' '
}

function New-RolePage([string]$role, [string]$fileName, [string[]]$navItems) {
  $title = Get-Label $fileName
  $nav = ""
  foreach ($item in $navItems) {
    $label = Get-Label $item
    $active = if ($item -eq $fileName) { "active" } else { "" }
    $nav += ('      <a class="{0}" href="{1}.html">{2}</a>' -f $active, $item, $label) + "`n"
  }

  $content = @"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>$title</title>
  <link rel="stylesheet" href="../style.css" />
</head>
<body>
  <div class="dashboard">
    <div class="sidebar">
      <h3>Academic System</h3>
$nav      <a href="../profile.html">Profile</a>
      <a href="../index.html" onclick="localStorage.clear()">Logout</a>
    </div>

    <div class="main-content">
      <div class="top-bar">
        <h2>$title</h2>
        <span class="top-user" id="userName"></span>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><h3>Today's Summary</h3><div class="number">24</div></div>
        <div class="stat-card"><h3>Pending Tasks</h3><div class="number">8</div></div>
        <div class="stat-card"><h3>Updated Records</h3><div class="number">16</div></div>
        <div class="stat-card"><h3>Announcements</h3><div class="number">5</div></div>
      </div>

      <div class="card">
        <h3>$title Workspace</h3>
        <p class="pill">Professional white-blue interface ready for integration.</p>
      </div>

      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Details</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>$title Plan</td>
              <td>Primary module configured successfully</td>
              <td><span class="pill">Ready</span></td>
            </tr>
            <tr>
              <td>Data Sync</td>
              <td>Waiting for API mapping extension</td>
              <td><span class="pill">Pending</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <script>
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user || user.role !== '$role') {
      window.location.href = '../index.html';
    } else {
      document.getElementById('userName').innerText = user.full_name;
    }
  </script>
</body>
</html>
"@

  Set-Content -Path (Join-Path $root "$role\$fileName.html") -Value $content
}

$adminPages = @('dashboard','users','classes','subjects','timetable','fees','exams','reports','announcements','parent-linking','registrations','backup')
$facultyPages = @('dashboard','attendance','grades','assignments','class-roster','announcements','reports','timetable')
$studentPages = @('dashboard','timetable','attendance','grades','report-card','assignments','exam-schedule','course-registration','fee-status','announcements')
$parentPages = @('dashboard','attendance','grades','fee-status','timetable','exam-schedule','announcements','contact-teacher','payment')

foreach ($p in $adminPages) {
  if ($p -in @('users', 'registrations', 'exams', 'classes', 'subjects', 'timetable', 'fees', 'reports', 'announcements', 'parent-linking', 'student-subjects', 'dashboard')) { continue }
  New-RolePage -role 'admin' -fileName $p -navItems $adminPages
}
foreach ($p in $facultyPages) { New-RolePage -role 'faculty' -fileName $p -navItems $facultyPages }
foreach ($p in $studentPages) {
  if ($p -in @('dashboard', 'timetable', 'attendance', 'grades', 'report-card', 'assignments', 'exam-schedule', 'course-registration', 'fee-status', 'announcements')) { continue }
  New-RolePage -role 'student' -fileName $p -navItems $studentPages
}
foreach ($p in $parentPages) { New-RolePage -role 'parent' -fileName $p -navItems $parentPages }

$profilePage = @"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Profile</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="login-shell">
    <div class="login-container">
      <div class="brand">
        <h1>My Profile</h1>
        <p>Account overview in white-blue theme</p>
      </div>
      <div class="card">
        <h3 id="name">Name</h3>
        <p class="message" id="email"></p>
        <p class="message" id="role"></p>
      </div>
      <button onclick="window.history.back()">Back</button>
      <button style="margin-top:10px" onclick="localStorage.clear(); window.location.href='index.html'">Logout</button>
    </div>
  </div>
  <script>
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
      window.location.href = 'index.html';
    } else {
      document.getElementById('name').innerText = user.full_name;
      document.getElementById('email').innerText = user.email;
      document.getElementById('role').innerText = 'Role: ' + user.role;
    }
  </script>
</body>
</html>
"@
Set-Content -Path (Join-Path $root 'profile.html') -Value $profilePage

$students = @"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Students</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="login-shell">
    <div class="login-container">
      <div class="brand"><h1>Students Module</h1><p>Use role-based portal navigation</p></div>
      <button onclick="window.location.href='student/dashboard.html'">Open Student Dashboard</button>
      <button style="margin-top:10px" onclick="window.location.href='admin/users.html'">Open Admin Users</button>
    </div>
  </div>
</body>
</html>
"@
Set-Content -Path (Join-Path $root 'students.html') -Value $students

$teachers = @"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Faculty</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="login-shell">
    <div class="login-container">
      <div class="brand"><h1>Faculty Module</h1><p>Use role-based portal navigation</p></div>
      <button onclick="window.location.href='faculty/dashboard.html'">Open Faculty Dashboard</button>
      <button style="margin-top:10px" onclick="window.location.href='admin/users.html'">Open Admin Users</button>
    </div>
  </div>
</body>
</html>
"@
Set-Content -Path (Join-Path $root 'teachers.html') -Value $teachers

Write-Output "Frontend role pages refreshed successfully."
