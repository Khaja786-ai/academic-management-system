(function () {
  function setHtml(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
  }

  function childLabel(child) {
    if (!child) return 'No linked children';
    const classText = child.class_name ? ` - ${child.class_name}${child.section ? ' ${child.section}' : ''}` : '';
    return `${child.student_name || '-'} (${child.student_id || '-'})${classText}`;
  }

  function selectedChildName(ctx) {
    return ctx.selectedChild ? (ctx.selectedChild.student_name || ctx.selectedChild.student?.full_name || '-') : '-';
  }

  function selectedChildClass(ctx) {
    if (!ctx.selectedChild) return '-';
    const cls = ctx.selectedChild.class_name || ctx.selectedChild.student?.class_name || '-';
    const sec = ctx.selectedChild.section || ctx.selectedChild.student?.section;
    return sec ? `${cls} - ${sec}` : cls;
  }

  function selectedChildRowId(ctx) {
    return ctx.selectedChild ? (ctx.selectedChild.student_row_id || ctx.selectedChild.student?.id || null) : null;
  }

  function selectedChildCode(ctx) {
    return ctx.selectedChild ? (ctx.selectedChild.student_code || ctx.selectedChild.student_id || ctx.selectedChild.student?.student_id || '-') : '-';
  }

  function presentStatus(value) {
    return String(value || '').toLowerCase() === 'present';
  }

  function filterForSelectedChild(ctx, items) {
    const rowId = selectedChildRowId(ctx);
    if (!rowId) return [];
    if (!ctx.selectedChild) return [];
    return items.filter((item) => String(item.student_row_id || item.student_id) === String(rowId));
  }

  function renderShell(ctx, title, statsHtml, extraHtml, listHtml, tableHtml) {
    setText('pageTitle', title);
    setHtml('stats', statsHtml || '');
    setHtml('extra', extraHtml || '');
    setHtml('listWrap', listHtml || '');
    setHtml('tableWrap', tableHtml || '');
  }

  function renderDashboard(ctx) {
    const childCount = ctx.children.length;
    const attendanceRows = filterForSelectedChild(ctx, ctx.attendance);
    const gradesRows = filterForSelectedChild(ctx, ctx.grades);
    const rowId = selectedChildRowId(ctx);
    const feesRows = rowId ? (ctx.fees.filter((fee) => String(fee.student_id) === String(rowId))) : [];
    const paidCount = feesRows.filter((fee) => String(fee.status).toLowerCase() === 'paid').length;
    const pendingCount = feesRows.filter((fee) => String(fee.status).toLowerCase() !== 'paid').length;
    const present = attendanceRows.filter((row) => presentStatus(row.status)).length;
    const attendancePct = attendanceRows.length ? Math.round((present / attendanceRows.length) * 100) : 0;
    const unreadAnnouncements = ctx.announcements.filter((a) => a.is_active !== 0 && (a.target_role === 'all' || a.target_role === 'parent')).length;

    renderShell(
      ctx,
      'Dashboard',
      `
        <div class="stat-card"><h3>Linked Children</h3><div class="number">${childCount}</div></div>
        <div class="stat-card"><h3>Attendance %</h3><div class="number">${attendancePct}%</div></div>
        <div class="stat-card"><h3>Paid Fees</h3><div class="number">${paidCount}</div></div>
        <div class="stat-card"><h3>Pending Fees</h3><div class="number">${pendingCount}</div></div>
      `,
      ctx.selectedChild ? `
        <div class="card" style="margin-bottom:16px">
          <h3>Child Details</h3>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
            <div style="padding:10px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">Name</div><div style="font-weight:600">${selectedChildName(ctx)}</div></div>
            <div style="padding:10px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">Student ID</div><div style="font-weight:600">${selectedChildCode(ctx)}</div></div>
            <div style="padding:10px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">Roll Number</div><div style="font-weight:600">${ctx.selectedChild.roll_number || ctx.selectedChild.student_record?.roll_number || '-'}</div></div>
            <div style="padding:10px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">Class</div><div style="font-weight:600">${selectedChildClass(ctx)}</div></div>
            <div style="padding:10px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">Email</div><div style="font-weight:600">${ctx.selectedChild.email || ctx.selectedChild.student_record?.email || '-'}</div></div>
            <div style="padding:10px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">Relationship</div><div style="font-weight:600">${ctx.selectedChild.relationship || '-'}</div></div>
          </div>
        </div>
      ` : `<div class="card"><h3>No linked child</h3><p>Ask the admin to connect your child account.</p></div>`,
      `
        <div class="card" style="margin-bottom:16px">
          <h3>Recent Announcements</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Title</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Target</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Created</th></tr></thead>
            <tbody>
              ${ctx.announcements.slice(0, 5).map((a) => `<tr><td style="padding:10px;border:1px solid #ddd">${a.title || '-'}</td><td style="padding:10px;border:1px solid #ddd">${a.target_role || '-'}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(a.created_at)}</td></tr>`).join('') || '<tr><td colspan="3" style="padding:14px;text-align:center">No announcements</td></tr>'}
            </tbody>
          </table>
        </div>
      `,
      `
        <div class="card">
          <h3>Recent Marks</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Exam</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Marks</th><th style="padding:10px;border:1px solid #ddd;text-align:left">%</th></tr></thead>
            <tbody>
              ${gradesRows.slice(0, 5).map((g) => `<tr><td style="padding:10px;border:1px solid #ddd">${g.subject_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${g.exam_type || '-'}</td><td style="padding:10px;border:1px solid #ddd">${g.marks_obtained || '-'} / ${g.total_marks || '-'}</td><td style="padding:10px;border:1px solid #ddd">${g.percentage || '-'}%</td></tr>`).join('') || '<tr><td colspan="4" style="padding:14px;text-align:center">No marks found</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderAttendance(ctx) {
    const rows = filterForSelectedChild(ctx, ctx.attendance);
    const present = rows.filter((row) => presentStatus(row.status)).length;
    const pct = rows.length ? Math.round((present / rows.length) * 100) : 0;
    const bySubject = {};
    rows.forEach((row) => {
      const key = row.subject_name || 'Unknown';
      if (!bySubject[key]) bySubject[key] = { present: 0, total: 0 };
      const periods = Number(row.periods_taken) || 1;
      bySubject[key].total += periods;
      if (presentStatus(row.status)) bySubject[key].present += periods;
    });

    renderShell(
      ctx,
      'Attendance',
      `
        <div class="stat-card"><h3>Total Records</h3><div class="number">${rows.length}</div></div>
        <div class="stat-card"><h3>Present</h3><div class="number">${present}</div></div>
        <div class="stat-card"><h3>Attendance %</h3><div class="number">${pct}%</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
      `,
      `
        <div class="card"><h3>Child Details</h3><p>${selectedChildName(ctx)} | ${selectedChildClass(ctx)}</p></div>
      `,
      `
        <div class="card" style="margin-bottom:16px">
          <h3>Subject-wise Attendance</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Present Periods</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Total Periods</th><th style="padding:10px;border:1px solid #ddd;text-align:left">%</th></tr></thead>
            <tbody>
              ${Object.keys(bySubject).length ? Object.keys(bySubject).sort().map((name) => {
                const item = bySubject[name];
                const percent = item.total ? Math.round((item.present / item.total) * 100) : 0;
                return `<tr><td style="padding:10px;border:1px solid #ddd">${name}</td><td style="padding:10px;border:1px solid #ddd">${item.present}</td><td style="padding:10px;border:1px solid #ddd">${item.total}</td><td style="padding:10px;border:1px solid #ddd">${percent}%</td></tr>`;
              }).join('') : '<tr><td colspan="4" style="padding:14px;text-align:center">No attendance found</td></tr>'}
            </tbody>
          </table>
        </div>
      `,
      `
        <div class="card">
          <h3>Attendance Records</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Date</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Status</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Periods</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Remarks</th></tr></thead>
            <tbody>
              ${rows.slice(0, 100).map((row) => `<tr><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(row.attendance_date)}</td><td style="padding:10px;border:1px solid #ddd">${row.subject_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.status || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.periods_taken || 1}</td><td style="padding:10px;border:1px solid #ddd">${row.remarks || '-'}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:14px;text-align:center">No attendance records</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderGrades(ctx) {
    const rows = filterForSelectedChild(ctx, ctx.grades);
    const avg = rows.length ? Math.round(rows.reduce((sum, row) => sum + (Number(row.percentage) || 0), 0) / rows.length) : 0;
    const highest = rows.length ? rows.reduce((best, row) => (Number(row.percentage) || 0) > (Number(best.percentage) || 0) ? row : best, rows[0]) : null;

    renderShell(
      ctx,
      'Marks',
      `
        <div class="stat-card"><h3>Marks Entries</h3><div class="number">${rows.length}</div></div>
        <div class="stat-card"><h3>Average %</h3><div class="number">${avg}%</div></div>
        <div class="stat-card"><h3>Highest</h3><div class="number">${highest ? `${highest.grade || highest.percentage || '-'} ` : '-'}</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
      `,
      `
        <div class="card"><h3>Child Details</h3><p>${selectedChildName(ctx)} | ${selectedChildClass(ctx)}</p></div>
      `,
      '',
      `
        <div class="card">
          <h3>Marks</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Date</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Exam</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Marks</th><th style="padding:10px;border:1px solid #ddd;text-align:left">%</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Grade</th></tr></thead>
            <tbody>
              ${rows.slice(0, 100).map((row) => `<tr><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(row.exam_date)}</td><td style="padding:10px;border:1px solid #ddd">${row.subject_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.exam_type || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.marks_obtained || '-'} / ${row.total_marks || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.percentage || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.grade || '-'}</td></tr>`).join('') || '<tr><td colspan="6" style="padding:14px;text-align:center">No marks found</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderFees(ctx) {
    const rowId = selectedChildRowId(ctx);
    const fees = rowId ? ctx.fees.filter((fee) => String(fee.student_id) === String(rowId)) : [];
    const paid = fees.filter((fee) => String(fee.status).toLowerCase() === 'paid').length;
    const pending = fees.filter((fee) => String(fee.status).toLowerCase() !== 'paid').length;
    const amountDue = fees.filter((fee) => String(fee.status).toLowerCase() !== 'paid').reduce((sum, fee) => sum + (Number(fee.amount) || 0), 0);

    renderShell(
      ctx,
      'Fee Status',
      `
        <div class="stat-card"><h3>Paid</h3><div class="number">${paid}</div></div>
        <div class="stat-card"><h3>Pending</h3><div class="number">${pending}</div></div>
        <div class="stat-card"><h3>Amount Due</h3><div class="number">${amountDue.toFixed(2)}</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
      `,
      `
        <div class="card"><h3>Child Details</h3><p>${selectedChildName(ctx)} | ${selectedChildClass(ctx)}</p></div>
      `,
      '',
      `
        <div class="card">
          <h3>Fee Records</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Fee Type</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Amount</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Due Date</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Status</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Payment Method</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Receipt</th></tr></thead>
            <tbody>
              ${fees.map((fee) => `<tr><td style="padding:10px;border:1px solid #ddd">${fee.fee_type || '-'}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatMoney(fee.amount)}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(fee.due_date)}</td><td style="padding:10px;border:1px solid #ddd">${fee.status || '-'}</td><td style="padding:10px;border:1px solid #ddd">${fee.payment_method || '-'}</td><td style="padding:10px;border:1px solid #ddd">${fee.receipt_url ? `<a href="${ctx.apiBase}${fee.receipt_url}" target="_blank">View</a>` : '-'}</td></tr>`).join('') || '<tr><td colspan="6" style="padding:14px;text-align:center">No fee records</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderTimetable(ctx) {
    const classId = ctx.selectedChild ? ctx.selectedChild.class_id : null;
    const rows = classId ? ctx.timetable.filter((row) => String(row.class_id) === String(classId)) : [];
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const todayRows = rows.filter((row) => row.day_of_week === today);

    renderShell(
      ctx,
      'Timetable',
      `
        <div class="stat-card"><h3>Slots</h3><div class="number">${rows.length}</div></div>
        <div class="stat-card"><h3>Today</h3><div class="number">${todayRows.length}</div></div>
        <div class="stat-card"><h3>Class</h3><div class="number">${classId || '-'}</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
      `,
      `
        <div class="card"><h3>Child Details</h3><p>${selectedChildName(ctx)} | ${selectedChildClass(ctx)}</p></div>
      `,
      '',
      `
        <div class="card">
          <h3>Timetable</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Day</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Time</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Faculty</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Room</th></tr></thead>
            <tbody>
              ${rows.map((row) => `<tr><td style="padding:10px;border:1px solid #ddd">${row.day_of_week || '-'}</td><td style="padding:10px;border:1px solid #ddd">${String(row.start_time || '').slice(0, 5)} - ${String(row.end_time || '').slice(0, 5)}</td><td style="padding:10px;border:1px solid #ddd">${row.subject_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.faculty_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.room_number || '-'}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:14px;text-align:center">No timetable found</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderExams(ctx) {
    const classId = ctx.selectedChild ? ctx.selectedChild.class_id : null;
    const rows = classId ? ctx.exams.filter((row) => String(row.class_id) === String(classId)) : [];
    const upcoming = rows.filter((row) => row.exam_date && new Date(row.exam_date) >= new Date(new Date().toDateString())).length;

    renderShell(
      ctx,
      'Exam Schedule',
      `
        <div class="stat-card"><h3>Total Exams</h3><div class="number">${rows.length}</div></div>
        <div class="stat-card"><h3>Upcoming</h3><div class="number">${upcoming}</div></div>
        <div class="stat-card"><h3>Class</h3><div class="number">${classId || '-'}</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
      `,
      `
        <div class="card"><h3>Child Details</h3><p>${selectedChildName(ctx)} | ${selectedChildClass(ctx)}</p></div>
      `,
      '',
      `
        <div class="card">
          <h3>Exam Schedule</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Exam</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Date</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Time</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Room</th></tr></thead>
            <tbody>
              ${rows.map((row) => `<tr><td style="padding:10px;border:1px solid #ddd">${row.exam_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.subject_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(row.exam_date)}</td><td style="padding:10px;border:1px solid #ddd">${String(row.start_time || '').slice(0, 5)} - ${String(row.end_time || '').slice(0, 5)}</td><td style="padding:10px;border:1px solid #ddd">${row.room_number || '-'}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:14px;text-align:center">No exams found</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderAnnouncements(ctx) {
    const rows = ctx.announcements.filter((row) => row.target_role === 'all' || row.target_role === 'parent');
    renderShell(
      ctx,
      'Announcements',
      `
        <div class="stat-card"><h3>Total</h3><div class="number">${rows.length}</div></div>
        <div class="stat-card"><h3>Active</h3><div class="number">${rows.filter((row) => row.is_active !== 0).length}</div></div>
        <div class="stat-card"><h3>Children</h3><div class="number">${ctx.children.length}</div></div>
        <div class="stat-card"><h3>Unread</h3><div class="number">${rows.filter((row) => row.is_active !== 0).length}</div></div>
      `,
      '',
      '',
      `
        <div class="card">
          <h3>Announcements</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Title</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Content</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Created</th></tr></thead>
            <tbody>
              ${rows.slice(0, 100).map((row) => `<tr><td style="padding:10px;border:1px solid #ddd">${row.title || '-'}</td><td style="padding:10px;border:1px solid #ddd">${row.content || '-'}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(row.created_at)}</td></tr>`).join('') || '<tr><td colspan="3" style="padding:14px;text-align:center">No announcements</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );
  }

  function renderPayment(ctx) {
    const rowId = selectedChildRowId(ctx);
    const fees = rowId ? ctx.fees.filter((fee) => String(fee.student_id) === String(rowId)) : [];
    const pendingFees = fees.filter((fee) => String(fee.status).toLowerCase() !== 'paid');
    renderShell(
      ctx,
      'Payment',
      `
        <div class="stat-card"><h3>Pending Fees</h3><div class="number">${pendingFees.length}</div></div>
        <div class="stat-card"><h3>Amount Due</h3><div class="number">${pendingFees.reduce((sum, fee) => sum + (Number(fee.amount) || 0), 0).toFixed(2)}</div></div>
        <div class="stat-card"><h3>Paid</h3><div class="number">${fees.filter((fee) => String(fee.status).toLowerCase() === 'paid').length}</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
      `,
      `
        <div class="card" style="margin-bottom:16px">
          <h3>Pay Fee</h3>
          <div class="row">
            <select id="feeSelect" style="min-width:260px;padding:10px;border:1px solid #d6dbe4;border-radius:8px"></select>
            <select id="paymentMethod" style="min-width:160px;padding:10px;border:1px solid #d6dbe4;border-radius:8px">
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
            <input id="transactionId" placeholder="Transaction ID" style="min-width:220px;padding:10px;border:1px solid #d6dbe4;border-radius:8px" />
            <button class="btn btn-primary" onclick="window.ParentPortalPay && window.ParentPortalPay()">Pay Now</button>
          </div>
          <div id="paymentMsg" class="msg" style="display:none"></div>
        </div>
      `,
      '',
      `
        <div class="card">
          <h3>Fee Records</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Fee Type</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Amount</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Due Date</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Status</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Paid Date</th></tr></thead>
            <tbody>
              ${fees.map((fee) => `<tr><td style="padding:10px;border:1px solid #ddd">${fee.fee_type || '-'}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatMoney(fee.amount)}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(fee.due_date)}</td><td style="padding:10px;border:1px solid #ddd">${fee.status || '-'}</td><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(fee.paid_date)}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:14px;text-align:center">No fee records</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );

    const feeSelect = document.getElementById('feeSelect');
    if (feeSelect) {
      const options = pendingFees.map((fee) => `<option value="${fee.id}">${fee.fee_type || '-'} - ${ctx.formatMoney(fee.amount)}</option>`).join('');
      feeSelect.innerHTML = options || '<option value="">No pending fees</option>';
      feeSelect.disabled = !pendingFees.length;
    }

    window.ParentPortalPay = async function () {
      const feeId = document.getElementById('feeSelect') ? document.getElementById('feeSelect').value : '';
      if (!feeId) {
        ctx.showMessage('paymentMsg', 'No pending fee selected', true);
        return;
      }
      const fee = pendingFees.find((item) => String(item.id) === String(feeId));
      const payload = {
        paid_date: new Date().toISOString().slice(0, 10),
        payment_method: document.getElementById('paymentMethod') ? document.getElementById('paymentMethod').value : 'Cash',
        transaction_id: document.getElementById('transactionId') ? document.getElementById('transactionId').value.trim() : '',
        student_id: fee.student_id,
        fee_type: fee.fee_type,
        amount: fee.amount,
        due_date: fee.due_date,
      };
      try {
        const result = await ctx.fetchJson(ctx.apiBase + '/api/fees/' + fee.id + '/pay', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!result.success) {
          ctx.showMessage('paymentMsg', result.message || 'Payment failed', true);
          return;
        }
        ctx.showMessage('paymentMsg', 'Payment completed');
        window.location.reload();
      } catch (error) {
        ctx.showMessage('paymentMsg', error.message || 'Payment failed', true);
      }
    };
  }

  function renderContactTeacher(ctx) {
    const classId = ctx.selectedChild ? ctx.selectedChild.class_id : null;
    const classSubjects = classId ? ctx.subjects.filter((subject) => String(subject.class_id) === String(classId) && subject.faculty_id) : [];
    const teacherMap = new Map();
    classSubjects.forEach((subject) => {
      const facultyRecord = ctx.faculty.find((item) => String(item.id) === String(subject.faculty_id));
      if (facultyRecord && facultyRecord.user_id) teacherMap.set(String(facultyRecord.user_id), facultyRecord);
    });
    const teachers = [...teacherMap.values()];
    const messages = ctx.messages.slice(0, 100);

    renderShell(
      ctx,
      'Contact Teacher',
      `
        <div class="stat-card"><h3>Teachers</h3><div class="number">${teachers.length}</div></div>
        <div class="stat-card"><h3>Messages</h3><div class="number">${messages.length}</div></div>
        <div class="stat-card"><h3>Child</h3><div class="number">${ctx.children.length ? 1 : 0}</div></div>
        <div class="stat-card"><h3>Subjects</h3><div class="number">${classSubjects.length}</div></div>
      `,
      `
        <div class="card" style="margin-bottom:16px">
          <h3>Send Message</h3>
          <div class="row" style="margin-bottom:10px">
            <select id="teacherSelect" style="min-width:280px;padding:10px;border:1px solid #d6dbe4;border-radius:8px"></select>
            <input id="messageSubject" placeholder="Subject" style="min-width:240px;padding:10px;border:1px solid #d6dbe4;border-radius:8px" />
          </div>
          <div class="row" style="margin-bottom:10px">
            <textarea id="messageBody" placeholder="Type your message here" style="width:100%;min-height:120px;padding:10px;border:1px solid #d6dbe4;border-radius:8px"></textarea>
          </div>
          <button class="btn btn-primary" onclick="window.ParentPortalSendMessage && window.ParentPortalSendMessage()">Send</button>
          <div id="contactMsg" class="msg" style="display:none"></div>
        </div>
      `,
      '',
      `
        <div class="card">
          <h3>Messages</h3>
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:#f3f4f6"><th style="padding:10px;border:1px solid #ddd;text-align:left">Date</th><th style="padding:10px;border:1px solid #ddd;text-align:left">To</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Subject</th><th style="padding:10px;border:1px solid #ddd;text-align:left">Message</th></tr></thead>
            <tbody>
              ${messages.map((msg) => `<tr><td style="padding:10px;border:1px solid #ddd">${ctx.formatDate(msg.sent_at)}</td><td style="padding:10px;border:1px solid #ddd">${msg.receiver_name || '-'}</td><td style="padding:10px;border:1px solid #ddd">${msg.subject || '-'}</td><td style="padding:10px;border:1px solid #ddd">${msg.message || '-'}</td></tr>`).join('') || '<tr><td colspan="4" style="padding:14px;text-align:center">No messages</td></tr>'}
            </tbody>
          </table>
        </div>
      `
    );

    const teacherSelect = document.getElementById('teacherSelect');
    if (teacherSelect) {
      teacherSelect.innerHTML = teachers.length
        ? teachers.map((teacher) => `<option value="${teacher.user_id}">${teacher.full_name || teacher.faculty_id} (${teacher.email || '-'})</option>`).join('')
        : '<option value="">No teacher found</option>';
      teacherSelect.disabled = !teachers.length;
    }

    window.ParentPortalSendMessage = async function () {
      const receiverId = teacherSelect ? teacherSelect.value : '';
      const subject = document.getElementById('messageSubject') ? document.getElementById('messageSubject').value.trim() : '';
      const body = document.getElementById('messageBody') ? document.getElementById('messageBody').value.trim() : '';
      if (!receiverId || !subject || !body) {
        ctx.showMessage('contactMsg', 'Teacher, subject, and message are required', true);
        return;
      }
      try {
        const result = await ctx.fetchJson(ctx.apiBase + '/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sender_id: ctx.user.id, receiver_id: Number(receiverId), subject, message: body }),
        });
        if (!result.success) {
          ctx.showMessage('contactMsg', result.message || 'Message failed', true);
          return;
        }
        ctx.showMessage('contactMsg', 'Message sent');
        document.getElementById('messageSubject').value = '';
        document.getElementById('messageBody').value = '';
      } catch (error) {
        ctx.showMessage('contactMsg', error.message || 'Message failed', true);
      }
    };
  }

  async function boot() {
    const page = document.body.dataset.page || window.location.pathname.split('/').pop().replace(/\.html$/i, '');
    const ctx = await ParentPortal.loadContext();
    if (!ctx) return;
    const childSelect = document.getElementById('childSelect');
    ParentPortal.renderChildSelect(childSelect, ctx, () => window.location.reload());

    const actions = {
      dashboard: renderDashboard,
      attendance: renderAttendance,
      grades: renderGrades,
      'fee-status': renderFees,
      timetable: renderTimetable,
      'exam-schedule': renderExams,
      announcements: renderAnnouncements,
      payment: renderPayment,
      'contact-teacher': renderContactTeacher,
    };

    const renderFn = actions[page];
    if (renderFn) renderFn(ctx);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
