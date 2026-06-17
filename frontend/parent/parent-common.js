(function () {
  const apiBase = 'http://localhost:5000';
  const rawUser = localStorage.getItem('user');
  const user = rawUser ? JSON.parse(rawUser) : null;

  function asArray(data) {
    return Array.isArray(data) ? data : ((data && data.value) || []);
  }

  function formatDate(value) {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toLocaleDateString();
  }

  function formatMoney(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '-';
    return number.toFixed(2);
  }

  function showMessage(id, message, isError) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = 'block';
    el.innerText = message;
    el.style.background = isError ? '#fdecec' : '#e8f7ee';
    el.style.color = isError ? '#842029' : '#0f5132';
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.style.display = 'none';
    }, 4000);
  }

  function requireParent() {
    if (!user || user.role !== 'parent') {
      window.location.href = '../index.html';
      return null;
    }
    return user;
  }

  function setUserName() {
    const el = document.getElementById('userName');
    if (el && user) {
      el.innerText = user.full_name || user.name || 'Parent';
    }
  }

  async function fetchJson(url, options) {
    const response = await fetch(url, options);
    return await response.json();
  }

  async function loadContext() {
    const currentUser = requireParent();
    if (!currentUser) return null;

    setUserName();

    const [parentsData, linksData, studentsData, announcementsData, examsData, timetableData, attendanceData, gradesData, messagesData, facultyData, subjectsData] = await Promise.all([
      fetchJson(apiBase + '/api/parents').catch(() => []),
      fetchJson(apiBase + '/api/parent-students').catch(() => []),
      fetchJson(apiBase + '/api/students').catch(() => []),
      fetchJson(apiBase + '/api/announcements').catch(() => []),
      fetchJson(apiBase + '/api/exam-schedules').catch(() => []),
      fetchJson(apiBase + '/api/timetable').catch(() => []),
      fetchJson(apiBase + '/api/attendance').catch(() => []),
      fetchJson(apiBase + '/api/grades').catch(() => []),
      fetchJson(apiBase + '/api/messages?parent_user_id=' + encodeURIComponent(currentUser.id)).catch(() => []),
      fetchJson(apiBase + '/api/faculty').catch(() => []),
      fetchJson(apiBase + '/api/subjects').catch(() => []),
    ]);

    const parents = asArray(parentsData);
    const links = asArray(linksData);
    const students = asArray(studentsData);
    const announcements = asArray(announcementsData);
    const exams = asArray(examsData);
    const timetable = asArray(timetableData);
    const attendance = asArray(attendanceData);
    const grades = asArray(gradesData);
    const messages = asArray(messagesData);
    const faculty = asArray(facultyData);
    const subjects = asArray(subjectsData);

    const parent = parents.find((p) => String(p.user_id) === String(currentUser.id)) || null;
    const childLinks = links.filter((link) => String(link.parent_user_id) === String(currentUser.id));

    const children = childLinks.map((link) => {
      const resolvedRowId = link.student_row_id || link.student_id;
      const student = students.find((s) => String(s.id) === String(resolvedRowId));
      return {
        ...link,
        student_row_id: resolvedRowId || (student ? student.id : null),
        student_code: link.student_code || link.student_id || (student ? student.student_id : null),
        student: student || null,
        student_record: student || null,
        class_name: link.class_name || (student ? student.class_name : null),
        section: student ? student.section : null,
        roll_number: student ? student.roll_number : null,
        email: student ? student.email : null,
        class_id: student ? student.class_id : null,
        student_name: link.student_name || (student ? student.full_name : null),
      };
    });

    let selectedChildId = localStorage.getItem('parentSelectedChildId');
    if (!selectedChildId || !children.some((child) => String(child.student_row_id) === String(selectedChildId))) {
      selectedChildId = children[0] ? String(children[0].student_row_id) : '';
      if (selectedChildId) {
        localStorage.setItem('parentSelectedChildId', selectedChildId);
      }
    }

    const selectedChild = children.find((child) => String(child.student_row_id) === String(selectedChildId)) || null;
    const feeBuckets = await Promise.all(children.map((child) => fetchJson(apiBase + '/api/student-fees?student_id=' + encodeURIComponent(child.student_row_id)).catch(() => [])));
    const fees = feeBuckets.flatMap((bucket) => asArray(bucket));

    return {
      apiBase,
      user: currentUser,
      parent,
      links,
      children,
      selectedChild,
      announcements,
      exams,
      timetable,
      attendance,
      grades,
      fees,
      messages,
      faculty,
      subjects,
      formatDate,
      formatMoney,
      showMessage,
      asArray,
      fetchJson,
      setUserName,
      loadSelectedChild: () => {
        const value = localStorage.getItem('parentSelectedChildId');
        return children.find((child) => String(child.student_row_id) === String(value)) || children[0] || null;
      },
      saveSelectedChild: (studentId) => {
        localStorage.setItem('parentSelectedChildId', String(studentId));
      },
      childOptionsHtml: children.map((child) => `<option value="${child.student_row_id}">${child.student_name || '-'} (${child.student_code || child.student_row_id || '-'})</option>`).join(''),
    };
  }

  function renderChildSelect(selectEl, context, onChange) {
    if (!selectEl) return;
    if (!context.children.length) {
      selectEl.innerHTML = '<option value="">No linked children</option>';
      selectEl.disabled = true;
      return;
    }

    selectEl.disabled = false;
    selectEl.innerHTML = context.childOptionsHtml;
    selectEl.value = context.selectedChild ? String(context.selectedChild.student_row_id) : String(context.children[0].student_row_id);
    selectEl.onchange = () => {
      context.saveSelectedChild(selectEl.value);
      if (typeof onChange === 'function') onChange(selectEl.value);
    };
  }

  window.ParentPortal = {
    apiBase,
    loadContext,
    renderChildSelect,
    asArray,
    formatDate,
    formatMoney,
    showMessage,
    fetchJson,
  };
})();
