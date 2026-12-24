/* GCT Sahiwal — Student dashboard */
(function () {
  "use strict";
  const G = window.GCT;
  const { esc, db, icon, badge, statusBadge, table, pctBar, statCard, modal, toast, fmtDate, deptName, courseById, teacherById, gradeOf, pointsOf } = G;

  const session = G.requireRole("student");
  if (!session) return;
  const me = G.resolveUser(session);
  const d = () => db.all();
  const myCourses = () => G.coursesForDept(me.dept);
  const head = (t, s, a) => `<div class="page-head"><div><h2>${esc(t)}</h2>${s ? `<p>${esc(s)}</p>` : ""}</div><div class="actions">${a || ""}</div></div>`;
  const locked = (m) => `<div class="banner">${esc(m)}</div>`;
  const nav = [
    { id: "overview", label: "Dashboard", icon: "grid" },
    { id: "attendance", label: "Attendance", icon: "calendar" },
    { id: "results", label: "Results", icon: "clip" },
    { id: "timetable", label: "Timetable", icon: "book" },
    { id: "notices", label: "Notices", icon: "mail" },
    { id: "fees", label: "Fees", icon: "dollar" },
    { id: "profile", label: "My profile", icon: "user" },
    { id: "settings", label: "Settings", icon: "cog" },
    
  ];

  function myResults() {
    return myCourses().map((c) => ({ c, m: d().marks.find((x) => x.courseId === c.id && x.studentId === me.id && x.status === "approved" && x.final !== null) })).map((r) => ({ ...r, total: r.m ? r.m.mid + r.m.final : null, grade: r.m ? gradeOf(r.m.mid + r.m.final) : null }));
  }
  const gpa = () => { const g = myResults().filter((r) => r.grade); if (!g.length) return null; return g.reduce((s, r) => s + pointsOf(r.grade) * r.c.credits, 0) / g.reduce((s, r) => s + r.c.credits, 0); };
  const overall = () => G.attendanceOf(me.id).pct;
  const feesList = () => d().fees[me.id] || [];
  const due = () => feesList().filter((f) => f.status === "Pending").reduce((s, f) => s + f.amount, 0);
  const upcomingExams = () => d().exams.filter((e) => { const c = courseById(e.courseId); return c && (c.dept === "ALL" || c.dept === me.dept) && e.date >= G.today(); }).sort((a, b) => a.date.localeCompare(b.date));
  const rs = (n) => "Rs. " + Number(n).toLocaleString("en-PK");

  // Live notices loaded from the MySQL backend.
let studentNotices = [];
let noticesLoading = true;

function studentNoticeList(notices) {
  if (noticesLoading) {
    return '<p class="text-muted">Loading notices...</p>';
  }

  if (!notices.length) {
    return G.empty("No notices available.");
  }

  return notices.map((n) => `
    <div class="notice-card">
      <h4>
        ${esc(n.title)}
        ${n.priority === "high" ? badge("Important", "red") : ""}
        ${badge("Students", "grey")}
      </h4>

      <p>${esc(n.body)}</p>

      ${n.attachments?.length ? `
        <div class="mt-2 grid gap-2">
          ${n.attachments.map((file) => `
            <a
              href="${esc(window.GCT_API_BASE_URL + file.url)}"
              target="_blank"
              rel="noopener noreferrer"
              class="text-sm underline"
            >
              ${icon("download")} ${esc(file.name)}
            </a>
          `).join("")}
        </div>
      ` : ""}

      <div class="meta">
        <span>${fmtDate(n.created_at)}</span>
        <span>by GCT Admin</span>
      </div>
    </div>
  `).join("");
}

async function loadStudentNotices(ctx) {
  try {
    const result = await window.GCTApi.request("/api/notices/my");

    studentNotices = (result.notices || []).map((n) => ({
      ...n,
      attachments: n.attachments || []
    }));

  } catch (error) {
    console.error("Student notices could not be loaded:", error);
    studentNotices = [];
    G.toast(error.message || "Unable to load notices.", "err");

  } finally {
    noticesLoading = false;
    if (ctx) ctx.refresh();
  }
}
  function overview(view) {
    const a = overall(), g = gpa(), ex = upcomingExams(), h = new Date().getHours();
    const rows = myCourses().map((c) => ({ c, p: G.attendanceOf(me.id, c.id) }));
    view.innerHTML = `
      <div class="hero"><div><h2>${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${esc(me.name.split(" ")[0])}</h2><p>${esc(deptName(me.dept))} · Semester ${esc(me.semester)} · ${esc(me.roll)}</p></div><span class="chip">Class ${esc(me.section)}</span></div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
        ${d().settings.studentViewAttendance ? statCard("calendar", a === null ? "—" : a + "%", "Overall attendance", a !== null && a < 75 ? "red" : "green") : ""}
        ${d().settings.studentViewResults ? statCard("chart", g === null ? "—" : g.toFixed(2), "GPA (published results)") : ""}
        ${statCard("dollar", due() ? rs(due()) : "Clear", due() ? "Fee due" : "Fees", due() ? "amber" : "green")}
        ${statCard("clip", ex.length, "Upcoming exams")}
      </div>
      ${a !== null && a < 75 && d().settings.studentViewAttendance ? `<div class="banner">Your attendance is below the 75% minimum. Please speak to your teachers.</div>` : ""}
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div class="grid gap-4">
          ${d().settings.studentViewAttendance ? `<div class="card"><div class="card-h"><h3>Attendance by subject</h3><a href="#attendance">Details</a></div><div class="card-b">${rows.map((r) => `<div class="mb-3"><div class="flex justify-between"><span>${esc(r.c.name)}</span><span class="s text-muted">${r.p.att}/${r.p.total}</span></div>${pctBar(r.p.pct)}</div>`).join("")}</div></div>` : ""}
          <div class="card"><div class="card-h"><h3>Upcoming exams</h3></div>${table([{ h: "Exam", f: (e) => esc(e.title) }, { h: "Date", f: (e) => fmtDate(e.date) }, { h: "Time", f: (e) => esc(e.time) }, { h: "Venue", f: (e) => esc(e.room) }], ex, "No exams scheduled.")}</div>
        </div>
        <div class="card self-start"><div class="card-h"><h3>Notices</h3><a href="#notices">All</a></div><div class="card-b flush">${studentNoticeList(studentNotices.slice(0, 4))}</div></div>
      </div>`;
  }

  function attendance(view) {
    if (!d().settings.studentViewAttendance) { view.innerHTML = head("Attendance") + locked("Attendance is hidden by the administrator right now."); return; }
    const rows = myCourses().map((c) => ({ c, p: G.attendanceOf(me.id, c.id) }));
    const recent = d().attendance.filter((x) => me.id in x.marks).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
    const lab = { P: badge("Present", "green"), A: badge("Absent", "red"), L: badge("Late", "amber") };
    view.innerHTML = head("Attendance", "Minimum required attendance is 75% per subject.", `<span class="badge ${overall() !== null && overall() < 75 ? "red" : "green"}">Overall ${overall() === null ? "—" : overall() + "%"}</span>`) +
      `<div class="card mb-4">${table([{ h: "Subject", f: (r) => `<b>${esc(r.c.name)}</b><br><small class="text-muted">${esc((teacherById(r.c.teacherId) || {}).name || "")}</small>` }, { h: "Held", cls: "num", f: (r) => r.p.total }, { h: "Attended", cls: "num", f: (r) => r.p.att }, { h: "Percentage", f: (r) => pctBar(r.p.pct) }], rows)}</div>
      <div class="card"><div class="card-h"><h3>Recent classes</h3></div>${table([{ h: "Date", f: (x) => fmtDate(x.date) }, { h: "Subject", f: (x) => esc((courseById(x.courseId) || {}).name) }, { h: "Status", f: (x) => lab[x.marks[me.id]] }], recent, "No classes recorded yet.")}</div>`;
  }

  function results(view, ctx) {
    if (!d().settings.studentViewResults) { view.innerHTML = head("Results") + locked("Results are hidden by the administrator right now."); return; }
    const r = myResults(), g = gpa();
    view.innerHTML = head("Results", "Only results approved by the college are shown here.", `<button class="btn" data-act="print">Print</button>`) +
      `<div class="grid grid-cols-1 gap-4 md:grid-cols-3 mb-4">${statCard("chart", g === null ? "—" : g.toFixed(2), "GPA")}${statCard("clip", r.filter((x) => x.grade).length + " / " + r.length, "Subjects published", "green")}${statCard("check", r.filter((x) => x.grade && x.grade !== "F").length, "Subjects passed", "green")}</div>
      <div class="card">${table([{ h: "Subject", f: (x) => `<b>${esc(x.c.name)}</b><br><small class="text-muted">${esc(x.c.code)} · ${x.c.credits} cr</small>` }, { h: "Mid /30", cls: "num", f: (x) => (x.m ? x.m.mid : "—") }, { h: "Final /70", cls: "num", f: (x) => (x.m ? x.m.final : "—") }, { h: "Total", cls: "num", f: (x) => (x.total === null ? "—" : x.total) }, { h: "Grade", f: (x) => x.grade ? badge(x.grade, x.grade === "F" ? "red" : "green") : badge("Awaiting publication", "grey") }], r)}</div>`;
    ctx.act.print = () => window.print();
  }

  function timetable(view) {
    view.innerHTML = head("Timetable", `${deptName(me.dept)} · Semester ${me.semester}`) + `<div class="card">${G.timetableGrid(d().timetable.filter((e) => e.dept === me.dept))}</div>`;
  }
  function notices(view) {
  view.innerHTML =
    head("Notices", "Announcements from the college.") +
    `<div class="card">${studentNoticeList(studentNotices)}</div>`;
}

  function fees(view, ctx) {
    const f = feesList();
    view.innerHTML = head("Fees", "Your semester fee history.", `<button class="btn" data-act="print">Print statement</button>`) + `<div class="grid grid-cols-1 gap-4 md:grid-cols-3 mb-4">${statCard("dollar", due() ? rs(due()) : "Rs. 0", "Outstanding", due() ? "amber" : "green")}${statCard("check", f.filter((x) => x.status === "Paid").length, "Semesters paid", "green")}</div><div class="card">${table([{ h: "Term", f: (x) => esc(x.term) }, { h: "Amount", cls: "num", f: (x) => rs(x.amount) }, { h: "Status", f: (x) => statusBadge(x.status) }], f, "No fee records.")}</div><p class="s text-muted mt-3">Pay at the college accounts office or authorised bank branch and keep the stamped challan.</p>`;
    ctx.act.print = () => window.print();
  }

  function profile(view, ctx) {
    view.innerHTML = head("My profile", "", `<button class="btn" data-act="edit">Edit contact details</button>`) + `<div class="card"><div class="card-b flex gap-[22px] flex-wrap"><span class="avatar lg">${esc(G.initials(me.name))}</span><dl class="kv flex-1 min-w-[260px]"><dt>Name</dt><dd>${esc(me.name)}</dd><dt>Roll number</dt><dd>${esc(me.roll)}</dd><dt>Department</dt><dd>${esc(deptName(me.dept))}</dd><dt>Class</dt><dd>Semester ${esc(me.semester)} · Section ${esc(me.section)}</dd><dt>Email</dt><dd>${esc(me.email || "—")}</dd><dt>Phone</dt><dd>${esc(me.phone || "—")}</dd><dt>Guardian</dt><dd>${esc(me.guardian || "—")}</dd><dt>Enrolled</dt><dd>${fmtDate(me.enrolled)}</dd></dl></div></div>`;
    ctx.act.edit = () => modal({ title: "Edit contact details", fields: [{ name: "phone", label: "Phone", value: me.phone, span: true }], onSubmit: (v) => { me.phone = v.phone; db.save(); toast("Saved.", "ok"); ctx.refresh(); } });
  }
  function settings(view, ctx) {
  view.innerHTML = head(
    "Settings",
    "Manage your account security."
  ) + `
    <div class="card">
      <div class="card-h">
        <h3>Security & Password</h3>
      </div>
      <div class="card-b">
        <form id="student-password-form" class="grid gap-4">
          <div>
            <label>Current / temporary password</label>
            <input
              type="password"
              name="currentPassword"
              required
              autocomplete="current-password"
            >
          </div>
          <div>
            <label>New password</label>
            <input
              type="password"
              name="newPassword"
              minlength="12"
              required
              autocomplete="new-password"
            >
          </div>
          <div>
            <label>Confirm new password</label>
            <input
              type="password"
              name="confirmPassword"
              minlength="12"
              required
              autocomplete="new-password"
            >
          </div>
          <button class="btn primary" type="submit">
            Update password
          </button>
        </form>
      </div>
    </div>
  `;

  const form = view.querySelector("#student-password-form");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const values = Object.fromEntries(new FormData(form));

    if (values.newPassword.length < 12) {
      toast("Password must contain at least 12 characters.", "err");
      return;
    }

    if (values.newPassword !== values.confirmPassword) {
      toast("New passwords do not match.", "err");
      return;
    }

    try {
      await GCTApi.request("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword
        })
      });

      toast("Password changed successfully.", "ok");
      form.reset();

    } catch (error) {
      toast(error.message || "Could not update password.", "err");
    }
  });
}




  const dashboardCtx = G.mount({
  role: "student",
  session,
  user: me,
  subtitle: me.roll,
  nav,
  panels: {
    overview,
    attendance,
    results,
    timetable,
    notices,
    fees,
    profile,
    settings
  }
});

if (dashboardCtx) {
  loadStudentNotices(dashboardCtx);
}
})();
