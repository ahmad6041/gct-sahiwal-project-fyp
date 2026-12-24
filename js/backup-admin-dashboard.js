/* GCT Sahiwal — Admin dashboard */
(function () {
  "use strict";
  const G = window.GCT;
  const { esc, db, icon, badge, statusBadge, table, userCell, pctBar, bars, donut, statCard, modal, confirmBox, toast, fmtDate, uid, deptName, courseById, teacherById, attendanceOf, gradeOf } = G;

  const session = G.requireRole("admin");
  if (!session) return;
  const me = G.resolveUser(session);
  const deptOptions = () => db.all().departments.map((d) => [d.id, d.name]);

  const nav = [
    { id: "overview", label: "Dashboard", icon: "grid" },
    { id: "students", label: "Students", icon: "cap" },
    { id: "teachers", label: "Teachers", icon: "users" },
    { id: "departments", label: "Departments", icon: "building" },
    { id: "courses", label: "Courses & Exams", icon: "book" },
    { id: "attendance", label: "Attendance", icon: "calendar" },
    { id: "results", label: "Results", icon: "clip" },
    { id: "notices", label: "Notices", icon: "mail" },
    { id: "admissions", label: "Admissions", icon: "inbox" },
    { id: "settings", label: "Settings", icon: "cog" },
  ];

  const head = (title, sub, actions) => `<div class="page-head"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div><div class="actions">${actions || ""}</div></div>`;
  const addBtn = (act, label) => `<button class="btn primary" data-act="${act}">${icon("plus")}${esc(label)}</button>`;
  const pendingResults = () => db.all().marks.filter((m) => m.status === "pending");
  const pendingApps = () => db.all().applications.filter((a) => a.status === "pending");

  /* ------------------------------ Overview ------------------------------ */
  function overview(view, ctx) {
    const d = db.all();
    const active = d.students.filter((s) => s.status === "active");
    let t = 0, a = 0; d.attendance.forEach((r) => Object.values(r.marks).forEach((m) => { t++; if (m !== "A") a++; }));
    const attPct = t ? Math.round((a / t) * 100) : null;
    const pr = pendingResults(), pa = pendingApps();
    const prGroups = new Set(pr.map((m) => m.courseId)).size;
    const h = new Date().getHours();
    const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    view.innerHTML = `
      <div class="hero"><div><h2>${hello}, ${esc(me.name.split(" ")[0])}</h2><p>Here is what is happening at Government College of Technology today.</p></div>
        <span class="chip">${d.settings.admissionsOpen ? "Admissions open" : "Admissions closed"}</span></div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
        ${statCard("cap", active.length, "Active students")}
        ${statCard("users", d.teachers.filter((x) => x.status === "active").length, "Teachers", "green")}
        ${statCard("building", d.departments.length, "Departments")}
        ${statCard("clip", pr.length ? prGroups : 0, "Result sets awaiting approval", pr.length ? "amber" : "green")}
      </div>
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div class="grid gap-4">
          <div class="card"><div class="card-h"><h3>Students per department</h3><a href="#departments">Manage</a></div><div class="card-b">${bars(d.departments.map((x) => ({ label: x.name.replace(" Technology", ""), value: active.filter((s) => s.dept === x.id).length })))}</div></div>
          <div class="card"><div class="card-h"><h3>Recent activity</h3><a href="#settings">Full log</a></div><div class="card-b flush"><ul class="list">${d.activity.slice(0, 6).map((l) => `<li><div><div class="t">${esc(l.text)}</div><div class="s">${esc(l.who)}</div></div><span class="s">${timeAgo(l.ts)}</span></li>`).join("")}</ul></div></div>
        </div>
        <div class="grid gap-4 content-start">
          <div class="card"><div class="card-h"><h3>College attendance</h3></div><div class="card-b"><div class="donut-wrap">${donut(attPct)}<div class="legend"><span>Average across all classes this term</span><span><a href="#attendance">View by course →</a></span></div></div></div></div>
          <div class="card"><div class="card-h"><h3>Needs your attention</h3></div><div class="card-b flush"><ul class="list">
            <li><div><div class="t">Marks awaiting approval</div><div class="s">${pr.length} entries · ${prGroups} course${prGroups === 1 ? "" : "s"}</div></div><a href="#results">Review</a></li>
            <li><div><div class="t">New admission applications</div><div class="s">${pa.length} pending</div></div><a href="#admissions">Open</a></li>
            <li><div><div class="t">Suspended accounts</div><div class="s">${d.students.filter((s) => s.status === "suspended").length + d.teachers.filter((s) => s.status === "suspended").length} accounts</div></div><a href="#settings">Settings</a></li></ul></div></div>
          <div class="card"><div class="card-h"><h3>Quick actions</h3></div><div class="card-b"><div class="quick">
            <button data-act="q-student">${icon("cap")}Add student</button><button data-act="q-teacher">${icon("users")}Add teacher</button>
            <button data-act="q-notice">${icon("mail")}Publish notice</button><a href="#results">${icon("clip")}Approve results</a></div></div></div>
        </div>
      </div>`;
    ctx.act["q-student"] = () => modal({ title: "Add student", fields: studentForm(), onSubmit: async (v) => { const ok = await saveStudent(v); if (ok) ctx.refresh(); return ok; } });
    ctx.act["q-teacher"] = () => { location.hash = "#teachers"; };
    ctx.act["q-notice"] = () => modal({ title: "Publish notice", fields: noticeForm(), submit: "Publish", onSubmit: (v) => { d.notices.unshift({ id: uid("N"), ...v, title: v.title.trim(), date: G.today(), by: me.name }); db.save(); db.log(me.name, `Published notice “${v.title.trim()}”`); toast("Notice published.", "ok"); ctx.refresh(); } });
  }
  function timeAgo(ts) { const m = Math.round((Date.now() - ts) / 6e4); return m < 60 ? Math.max(m, 1) + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; }

  /* ------------------------------ Students ------------------------------ */
  function studentForm(s) {
    const v = s || {};
    return [
      { name: "name", label: "Full name", value: v.name, required: true, span: true },
      { name: "roll", label: "Roll number", value: v.roll, required: true, placeholder: "DAE-CS-231045" },
      { name: "dept", label: "Department", type: "select", options: deptOptions(), value: v.dept || "CS" },
      { name: "semester", label: "Semester", type: "select", options: [1, 2, 3, 4, 5, 6], value: v.semester || 1 },
      { name: "section", label: "Class / section", type: "select", options: ["A", "B", "C"], value: v.section || "A" },
      { name: "email", label: "Email", type: "email", value: v.email, required: !s },
      { name: "phone", label: "Phone", value: v.phone },
      { name: "guardian", label: "Guardian", value: v.guardian, span: true },
    ];
  }
  async function saveStudent(vals, existing) {
    const d = db.all();
    if (d.students.some((s) => s.roll.toLowerCase() === vals.roll.trim().toLowerCase() && s.id !== (existing && existing.id))) { toast("That roll number already exists.", "err"); return false; }
    const rec = { ...vals, name: vals.name.trim(), roll: vals.roll.trim(), semester: Number(vals.semester) };
    if (existing) Object.assign(existing, rec);
    else {
      const student = { id: G.uid("S"), status: "active", enrolled: G.today(), ...rec };
      d.students.push(student);
      d.fees[student.id] = [{ term: `Semester ${student.semester} (current)`, amount: 18500, status: "Pending" }];
    }
    db.save(); db.log(me.name, `${existing ? "Updated" : "Added"} student ${rec.name}`); toast("Student saved.", "ok"); return true;
  }
  function students(view, ctx) {
    const st = { q: "", dept: "" };
    view.innerHTML = head("Students", "Add, assign and manage student accounts.", addBtn("add", "Add student")) + `<div class="card"><div class="toolbar"><input class="input search" data-input="q" placeholder="Search by name or roll number…" aria-label="Search students"><select class="input" data-change="dept" aria-label="Filter by department"><option value="">All departments</option>${deptOptions().map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select><span class="s text-muted" id="count"></span></div><div id="tbl"></div></div>`;
    const draw = () => {
      const rows = db.all().students.filter((s) => (!st.dept || s.dept === st.dept) && (!st.q || (s.name + " " + s.roll).toLowerCase().includes(st.q)));
      G.$("#count").textContent = rows.length + " students";
      G.$("#tbl").innerHTML = table([
        { h: "Student", f: (s) => userCell(s.name, s.roll) },
        { h: "Department", f: (s) => esc(deptName(s.dept)) },
        { h: "Class", f: (s) => `Sem ${esc(s.semester)} · ${esc(s.section)}` },
        { h: "Attendance", f: (s) => pctBar(attendanceOf(s.id).pct) },
        { h: "Status", f: (s) => statusBadge(s.status) },
        { h: "", cls: "acts", f: (s) => `<button class="btn sm" data-act="edit" data-id="${esc(s.id)}">Edit</button> <button class="btn sm" data-act="access" data-id="${esc(s.id)}">Access</button> <button class="btn sm danger" data-act="del" data-id="${esc(s.id)}">Delete</button>` },
      ], rows, "No students match your search.");
    };
    ctx.act.q = (el) => { st.q = el.value.trim().toLowerCase(); draw(); };
    ctx.act.dept = (el) => { st.dept = el.value; draw(); };
    ctx.act.add = () => modal({ title: "Add student", fields: studentForm(), onSubmit: async (v) => { const ok = await saveStudent(v); if (ok) draw(); return ok; } });
    ctx.act.edit = (el) => { const s = G.studentById(el.dataset.id); modal({ title: "Edit student", fields: studentForm(s), onSubmit: async (v) => { const ok = await saveStudent(v, s); if (ok) draw(); return ok; } }); };
    ctx.act.del = (el) => { const s = G.studentById(el.dataset.id); confirmBox(`Delete ${s.name}? Their attendance and marks records stay in history but the account is removed.`, () => { const d = db.all(); d.students = d.students.filter((x) => x.id !== s.id); db.save(); db.log(me.name, `Deleted student ${s.name}`); toast("Student deleted."); draw(); }, "Delete"); };
    ctx.act.access = (el) => accessModal(G.studentById(el.dataset.id), draw);
    draw();
  }
  function accessModal(rec, redraw) {
    const m = modal({ title: "Account access — " + rec.name, html: `<p class="mt-0">Status: ${statusBadge(rec.status)}. Suspended users are blocked from their dashboard.</p><div class="actions"><button type="button" class="btn ${rec.status === "active" ? "danger" : "green"}" data-do="toggle">${rec.status === "active" ? "Suspend access" : "Restore access"}</button></div><p class="s text-muted mb-0">Password recovery is managed by the college administrator. The self-hosted password-reset workflow is not included yet.</p>` });
    m.el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-do]"); if (!b) return;
      if (b.dataset.do === "toggle") {
        const next = rec.status === "active" ? "suspended" : "active";
        rec.status = next;
        db.save();
        db.log(me.name, `${next === "active" ? "Restored" : "Suspended"} demo status for ${rec.name}`);
        toast("Demo status updated locally.", "ok"); m.close(); redraw();
      }
    });
  }

  /* ------------------------------ Teachers ------------------------------ */
  function teacherForm(t) {
    const v = t || {};
    return [
      { name: "name", label: "Full name", value: v.name, required: true, span: true },
      { name: "empId", label: "Employee ID", value: v.empId, required: true, placeholder: "GCT-STF-0XX" },
      { name: "dept", label: "Department", type: "select", options: deptOptions(), value: v.dept || "CS" },
      { name: "email", label: "Email", type: "email", value: v.email, required: !t },
      { name: "phone", label: "Phone", value: v.phone },
      { name: "qualification", label: "Qualification", value: v.qualification, span: true },
    ];
  }
  function teachers(view, ctx) {
    const draw = () => {
      const d = db.all();
      view.querySelector("#tbl").innerHTML = table([
        { h: "Teacher", f: (t) => userCell(t.name, t.empId) },
        { h: "Department", f: (t) => esc(deptName(t.dept)) },
        { h: "Subjects assigned", f: (t) => { const cs = d.courses.filter((c) => c.teacherId === t.id); return cs.length ? cs.map((c) => badge(c.name, "grey")).join(" ") : '<span class="text-muted">None</span>'; } },
        { h: "Status", f: (t) => statusBadge(t.status) },
        { h: "", cls: "acts", f: (t) => `<button class="btn sm" data-act="assign" data-id="${esc(t.id)}">Subjects</button> <button class="btn sm" data-act="edit" data-id="${esc(t.id)}">Edit</button> <button class="btn sm" data-act="access" data-id="${esc(t.id)}">Access</button> <button class="btn sm danger" data-act="del" data-id="${esc(t.id)}">Delete</button>` },
      ], d.teachers, "No teachers yet.");
    };
    view.innerHTML = head("Teachers", "Create teacher accounts and assign them to subjects.", addBtn("add", "Add teacher")) + `<div class="card"><div id="tbl"></div></div>`;
    const save = async (vals, ex) => {
      const d = db.all();
      if (d.teachers.some((t) => t.empId.toLowerCase() === vals.empId.trim().toLowerCase() && t.id !== (ex && ex.id))) { toast("That employee ID already exists.", "err"); return false; }
      const rec = { ...vals, name: vals.name.trim(), empId: vals.empId.trim() };
      if (ex) Object.assign(ex, rec); else {
        const teacher = { id: G.uid("T"), status: "active", joined: G.today(), ...rec };
        d.teachers.push(teacher);
      }
      db.save(); db.log(me.name, `${ex ? "Updated" : "Created"} teacher account for ${rec.name}`); toast("Teacher saved.", "ok"); draw(); return true;
    };
    ctx.act.add = () => modal({ title: "Add teacher", fields: teacherForm(), onSubmit: (v) => save(v) });
    ctx.act.edit = (el) => { const t = G.teacherById(el.dataset.id); modal({ title: "Edit teacher", fields: teacherForm(t), onSubmit: (v) => save(v, t) }); };
    ctx.act.access = (el) => accessModal(G.teacherById(el.dataset.id), draw);
    ctx.act.del = (el) => { const t = G.teacherById(el.dataset.id); confirmBox(`Delete ${t.name}? Their subjects become unassigned.`, () => { const d = db.all(); d.courses.forEach((c) => { if (c.teacherId === t.id) c.teacherId = ""; }); d.teachers = d.teachers.filter((x) => x.id !== t.id); db.save(); db.log(me.name, `Deleted teacher ${t.name}`); draw(); toast("Teacher deleted."); }, "Delete"); };
    ctx.act.assign = (el) => {
      const t = G.teacherById(el.dataset.id), d = db.all();
      const boxes = d.courses.map((c) => `<label class="flex gap-2.5 items-center py-1.5 border-b border-line"><input type="checkbox" name="c" value="${esc(c.id)}" ${c.teacherId === t.id ? "checked" : ""}><span><b>${esc(c.name)}</b> <small class="text-muted">${esc(c.code)} · ${esc(c.dept === "ALL" ? "All depts" : c.dept)}${c.teacherId && c.teacherId !== t.id ? " · currently " + esc((teacherById(c.teacherId) || {}).name || "—") : ""}</small></span></label>`).join("");
      modal({ title: "Assign subjects — " + t.name, html: boxes, submit: "Save assignments", onSubmit: (_, form) => { const picked = new FormData(form).getAll("c"); d.courses.forEach((c) => { if (picked.includes(c.id)) c.teacherId = t.id; else if (c.teacherId === t.id) c.teacherId = ""; }); db.save(); db.log(me.name, `Updated subject assignments for ${t.name}`); toast("Assignments saved.", "ok"); draw(); } });
    };
    draw();
  }

  /* ------------------------------ Departments ------------------------------ */
  function departments(view, ctx) {
    const d = db.all();
    view.innerHTML = head("Departments", "Programs offered under TEVTA — three-year DAE.", addBtn("add", "Add department")) + `<div class="grid grid-cols-1 gap-4 md:grid-cols-3">${d.departments.map((x) => `
      <div class="card"><div class="card-h"><h3>${esc(x.name)}</h3>${badge(x.program)}</div><div class="card-b">
        <dl class="kv"><dt>Head</dt><dd>${esc(x.hod || "—")}</dd><dt>Students</dt><dd>${d.students.filter((s) => s.dept === x.id).length}</dd><dt>Teachers</dt><dd>${d.teachers.filter((t) => t.dept === x.id).length}</dd><dt>Courses</dt><dd>${d.courses.filter((c) => c.dept === x.id).length}</dd></dl>
        <div class="actions mt-3.5"><button class="btn sm" data-act="edit" data-id="${esc(x.id)}">Edit</button><button class="btn sm danger" data-act="del" data-id="${esc(x.id)}">Remove</button></div></div></div>`).join("")}</div>`;
    const form = (x) => [{ name: "name", label: "Department name", value: x && x.name, required: true, span: true }, { name: "id", label: "Short code", value: x && x.id, required: true, placeholder: "e.g. AUTO" }, { name: "program", label: "Program code", value: x && x.program, placeholder: "DAE-AUTO" }, { name: "hod", label: "Head of department", value: x && x.hod, span: true }];
    ctx.act.add = () => modal({ title: "Add department", fields: form(), onSubmit: (v) => { const code = v.id.trim().toUpperCase(); if (d.departments.some((z) => z.id === code)) { toast("Code already used.", "err"); return false; } d.departments.push({ id: code, name: v.name.trim(), program: v.program.trim() || "DAE-" + code, hod: v.hod.trim() }); db.save(); db.log(me.name, `Added department ${v.name}`); ctx.refresh(); } });
    ctx.act.edit = (el) => { const x = d.departments.find((z) => z.id === el.dataset.id); modal({ title: "Edit department", fields: form(x).filter((f) => f.name !== "id"), onSubmit: (v) => { Object.assign(x, { name: v.name.trim(), program: v.program.trim(), hod: v.hod.trim() }); db.save(); db.log(me.name, `Edited department ${x.name}`); ctx.refresh(); } }); };
    ctx.act.del = (el) => { const x = d.departments.find((z) => z.id === el.dataset.id); if (d.students.some((s) => s.dept === x.id) || d.courses.some((c) => c.dept === x.id)) return toast("Move or remove its students and courses first.", "err"); confirmBox(`Remove ${x.name}?`, () => { d.departments = d.departments.filter((z) => z !== x); db.save(); db.log(me.name, `Removed department ${x.name}`); ctx.refresh(); }, "Remove"); };
  }

  /* ------------------------------ Courses & exams ------------------------------ */
  function courses(view, ctx) {
    const d = db.all();
    const cForm = (c) => [{ name: "name", label: "Subject name", value: c && c.name, required: true, span: true }, { name: "code", label: "Code", value: c && c.code, required: true }, { name: "dept", label: "Department", type: "select", options: [["ALL", "All departments (common)"], ...deptOptions()], value: (c && c.dept) || "CS" }, { name: "semester", label: "Semester", type: "select", options: [1, 2, 3, 4, 5, 6], value: (c && c.semester) || 4 }, { name: "credits", label: "Credit hours", type: "number", min: 1, max: 6, value: (c && c.credits) || 3 }, { name: "teacherId", label: "Teacher", type: "select", options: [["", "— Unassigned —"], ...d.teachers.map((t) => [t.id, t.name])], value: (c && c.teacherId) || "", span: true }];
    view.innerHTML = head("Courses & Exams", "Subjects, semesters and examination schedule.", addBtn("add", "Add course")) + `<div class="card mb-4"><div class="card-h"><h3>Courses</h3></div>${table([
      { h: "Subject", f: (c) => `<b>${esc(c.name)}</b><br><small class="text-muted">${esc(c.code)}</small>` },
      { h: "Department", f: (c) => c.dept === "ALL" ? badge("Common", "grey") : esc(deptName(c.dept)) },
      { h: "Sem", f: (c) => esc(c.semester) }, { h: "Teacher", f: (c) => esc((teacherById(c.teacherId) || {}).name || "Unassigned") },
      { h: "", cls: "acts", f: (c) => `<button class="btn sm" data-act="edit" data-id="${esc(c.id)}">Edit</button> <button class="btn sm danger" data-act="del" data-id="${esc(c.id)}">Delete</button>` },
    ], d.courses)}</div>
    <div class="card"><div class="card-h"><h3>Examination schedule</h3><button class="btn sm" data-act="add-exam">${icon("plus")}Add exam</button></div>${table([
      { h: "Exam", f: (e) => esc(e.title) }, { h: "Date", f: (e) => fmtDate(e.date) }, { h: "Time", f: (e) => esc(e.time) }, { h: "Venue", f: (e) => esc(e.room) },
      { h: "", cls: "acts", f: (e) => `<button class="btn sm danger" data-act="del-exam" data-id="${esc(e.id)}">Delete</button>` },
    ], [...d.exams].sort((a, b) => a.date.localeCompare(b.date)), "No exams scheduled.")}</div>`;
    const save = (v, ex) => { const rec = { ...v, semester: Number(v.semester), credits: Number(v.credits) }; if (ex) Object.assign(ex, rec); else d.courses.push({ id: uid("C"), ...rec }); db.save(); db.log(me.name, `${ex ? "Updated" : "Added"} course ${v.name}`); ctx.refresh(); };
    ctx.act.add = () => modal({ title: "Add course", fields: cForm(), onSubmit: (v) => save(v) });
    ctx.act.edit = (el) => { const c = courseById(el.dataset.id); modal({ title: "Edit course", fields: cForm(c), onSubmit: (v) => save(v, c) }); };
    ctx.act.del = (el) => { const c = courseById(el.dataset.id); confirmBox(`Delete ${c.name}? Related timetable slots and exams are removed.`, () => { d.courses = d.courses.filter((x) => x !== c); d.timetable = d.timetable.filter((t) => t.courseId !== c.id); d.exams = d.exams.filter((e) => e.courseId !== c.id); db.save(); db.log(me.name, `Deleted course ${c.name}`); ctx.refresh(); }, "Delete"); };
    ctx.act["add-exam"] = () => modal({ title: "Schedule exam", fields: [{ name: "courseId", label: "Course", type: "select", options: d.courses.map((c) => [c.id, c.name]), span: true }, { name: "kind", label: "Type", type: "select", options: ["Mid Term", "Final Term", "Practical", "Quiz"] }, { name: "date", label: "Date", type: "date", required: true, value: G.today() }, { name: "time", label: "Time", type: "time", value: "09:00", required: true }, { name: "room", label: "Venue", required: true, placeholder: "Exam Hall A" }], onSubmit: (v) => { d.exams.push({ id: uid("E"), title: `${v.kind} — ${courseById(v.courseId).name}`, courseId: v.courseId, date: v.date, time: v.time, room: v.room }); db.save(); db.log(me.name, "Scheduled an exam"); ctx.refresh(); } });
    ctx.act["del-exam"] = (el) => { d.exams = d.exams.filter((e) => e.id !== el.dataset.id); db.save(); ctx.refresh(); };
  }

  /* ------------------------------ Attendance ------------------------------ */
  function attendance(view, ctx) {
    const d = db.all(); const st = { dept: "" };
    view.innerHTML = head("Attendance", "Monitor attendance across courses and spot students at risk (below 75%).") + `<div class="card mb-4"><div class="toolbar"><select class="input" data-change="dept" aria-label="Filter by department"><option value="">All departments</option>${deptOptions().map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></div><div id="by-course"></div></div><div class="card"><div class="card-h"><h3>Students below 75%</h3></div><div id="low"></div></div>`;
    const draw = () => {
      const cs = d.courses.filter((c) => !st.dept || c.dept === st.dept || c.dept === "ALL");
      G.$("#by-course").innerHTML = table([
        { h: "Course", f: (c) => `<b>${esc(c.name)}</b><br><small class="text-muted">${esc((teacherById(c.teacherId) || {}).name || "Unassigned")}</small>` },
        { h: "Classes held", cls: "num", f: (c) => d.attendance.filter((a) => a.courseId === c.id).length },
        { h: "Average attendance", f: (c) => { let t = 0, a = 0; d.attendance.filter((x) => x.courseId === c.id).forEach((x) => Object.values(x.marks).forEach((m) => { t++; if (m !== "A") a++; })); return pctBar(t ? Math.round((a / t) * 100) : null); } },
      ], cs, "No courses.");
      const low = d.students.filter((s) => !st.dept || s.dept === st.dept).map((s) => ({ s, p: attendanceOf(s.id) })).filter((x) => x.p.pct !== null && x.p.pct < 75).sort((a, b) => a.p.pct - b.p.pct);
      G.$("#low").innerHTML = table([{ h: "Student", f: (x) => userCell(x.s.name, x.s.roll) }, { h: "Department", f: (x) => esc(deptName(x.s.dept)) }, { h: "Attendance", f: (x) => pctBar(x.p.pct) }, { h: "Present / held", cls: "num", f: (x) => `${x.p.att} / ${x.p.total}` }], low, "Everyone is at or above 75%. 🎉");
    };
    ctx.act.dept = (el) => { st.dept = el.value; draw(); };
    draw();
  }

  /* ------------------------------ Results ------------------------------ */
  const totalOf = (m) => (m.final === null ? null : m.mid + m.final);
  function results(view, ctx) {
    const d = db.all();
    const group = (status) => { const g = {}; d.marks.filter((m) => m.status === status).forEach((m) => (g[m.courseId] = g[m.courseId] || []).push(m)); return g; };
    const pend = group("pending"), appr = group("approved");
    const pendRows = Object.entries(pend);
    view.innerHTML = head("Results", "Review marks submitted by teachers and publish them to students.", d.settings.resultsNeedApproval ? "" : '<span class="badge amber">Auto-publish is ON</span>') +
      (d.settings.resultsNeedApproval ? "" : `<div class="banner">Approval is switched off in Settings — teacher submissions publish immediately.</div>`) +
      `<div class="card mb-4"><div class="card-h"><h3>Awaiting approval</h3>${pendRows.length ? `<button class="btn sm green" data-act="approve-all">Approve all</button>` : ""}</div>${table([
        { h: "Course", f: ([cid]) => `<b>${esc((courseById(cid) || {}).name)}</b>` },
        { h: "Submitted by", f: ([cid]) => esc((teacherById((courseById(cid) || {}).teacherId) || {}).name || "—") },
        { h: "Entries", cls: "num", f: ([, ms]) => ms.length },
        { h: "", cls: "acts", f: ([cid]) => `<button class="btn sm" data-act="review" data-id="${esc(cid)}">Review</button> <button class="btn sm green" data-act="approve" data-id="${esc(cid)}">Approve</button>` },
      ], pendRows, "No marks are waiting for approval.")}</div>
      <div class="card"><div class="card-h"><h3>Published results</h3></div>${table([
        { h: "Course", f: ([cid]) => `<b>${esc((courseById(cid) || {}).name)}</b>` },
        { h: "Students", cls: "num", f: ([, ms]) => ms.length },
        { h: "Average total", cls: "num", f: ([, ms]) => { const t = ms.map(totalOf).filter((x) => x !== null); return t.length ? (t.reduce((a, b) => a + b, 0) / t.length).toFixed(1) + " / 100" : "—"; } },
        { h: "Pass rate", cls: "num", f: ([, ms]) => { const t = ms.map(totalOf).filter((x) => x !== null); return t.length ? Math.round((t.filter((x) => x >= 50).length / t.length) * 100) + "%" : "—"; } },
      ], Object.entries(appr), "Nothing published yet.")}</div>`;
    const setStatus = (cid, from, to) => d.marks.forEach((m) => { if (m.courseId === cid && m.status === from) m.status = to; });
    ctx.act.approve = (el) => { setStatus(el.dataset.id, "pending", "approved"); db.save(); db.log(me.name, `Approved results for ${courseById(el.dataset.id).name}`); toast("Results published.", "ok"); ctx.refresh(); };
    ctx.act["approve-all"] = () => { d.marks.forEach((m) => { if (m.status === "pending") m.status = "approved"; }); db.save(); db.log(me.name, "Approved all pending results"); toast("All pending results published.", "ok"); ctx.refresh(); };
    ctx.act.review = (el) => {
      const cid = el.dataset.id, c = courseById(cid), ms = (pend[cid] || []);
      const m = modal({ title: `Review — ${c.name}`, wide: true, html: table([{ h: "Student", f: (x) => esc((G.studentById(x.studentId) || {}).name || "—") }, { h: "Mid /30", cls: "num", f: (x) => x.mid }, { h: "Final /70", cls: "num", f: (x) => x.final }, { h: "Total", cls: "num", f: (x) => `${totalOf(x)} (${gradeOf(totalOf(x))})` }], ms) + `<div class="actions mt-3.5"><button type="button" class="btn green" data-do="ok">Approve &amp; publish</button><button type="button" class="btn danger" data-do="back">Return to teacher</button></div>` });
      m.el.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (!b) return; if (b.dataset.do === "ok") { setStatus(cid, "pending", "approved"); db.log(me.name, `Approved results for ${c.name}`); toast("Results published.", "ok"); } else { setStatus(cid, "pending", "draft"); db.log(me.name, `Returned results for ${c.name} to teacher`); toast("Returned to the teacher for correction."); } db.save(); m.close(); ctx.refresh(); });
    };
  }

  /* ------------------------------ Notices ------------------------------ */
  function noticeForm() { return [{ name: "title", label: "Title", required: true, span: true }, { name: "body", label: "Message", type: "textarea", required: true, span: true }, { name: "audience", label: "Audience", type: "select", options: [["all", "Everyone"], ["students", "Students"], ["teachers", "Teachers"]] }, { name: "priority", label: "Priority", type: "select", options: [["normal", "Normal"], ["high", "Important"]] }]; }
  function notices(view, ctx) {
    const d = db.all();
    view.innerHTML = head("Notices", "Announcements shown on student and teacher dashboards.", addBtn("add", "Publish notice")) + `<div class="card">${G.noticeList([...d.notices].sort((a, b) => b.date.localeCompare(a.date)), true)}</div>`;
    ctx.act.add = () => modal({ title: "Publish notice", fields: noticeForm(), submit: "Publish", onSubmit: (v) => { d.notices.unshift({ id: uid("N"), ...v, title: v.title.trim(), date: G.today(), by: me.name }); db.save(); db.log(me.name, `Published notice “${v.title.trim()}”`); toast("Notice published.", "ok"); ctx.refresh(); } });
    ctx.act["del-notice"] = (el) => confirmBox("Delete this notice?", () => { d.notices = d.notices.filter((n) => n.id !== el.dataset.id); db.save(); ctx.refresh(); }, "Delete");
  }

  /* ------------------------------ Admissions ------------------------------ */
  function admissions(view, ctx) {
    const d = db.all();
    view.innerHTML = head("Admissions", "Review applications and enroll accepted candidates.", `<label class="actions gap-2.5"><span>Applications open</span><input type="checkbox" class="toggle" data-change="open" ${d.settings.admissionsOpen ? "checked" : ""} aria-label="Admissions open"></label>`) + `<div class="card">${table([
      { h: "Applicant", f: (a) => userCell(a.name, a.phone) }, { h: "Program", f: (a) => esc(deptName(a.dept)) }, { h: "Matric %", cls: "num", f: (a) => a.matric.toFixed(1) }, { h: "Applied", f: (a) => fmtDate(a.date) },
      { h: "Status", f: (a) => a.status === "enrolled" ? badge("Enrolled", "green") : statusBadge(a.status) },
      { h: "", cls: "acts", f: (a) => a.status === "pending" ? `<button class="btn sm green" data-act="approve" data-id="${esc(a.id)}">Approve</button> <button class="btn sm danger" data-act="reject" data-id="${esc(a.id)}">Reject</button>` : a.status === "approved" ? `<button class="btn sm primary" data-act="enroll" data-id="${esc(a.id)}">Enroll as student</button>` : "" },
    ], [...d.applications].sort((a, b) => b.date.localeCompare(a.date)), "No applications.")}</div>`;
    const app = (el) => d.applications.find((a) => a.id === el.dataset.id);
    ctx.act.open = (el) => { d.settings.admissionsOpen = el.checked; db.save(); db.log(me.name, `Admissions ${el.checked ? "opened" : "closed"}`); toast(el.checked ? "Admissions are open." : "Admissions closed."); };
    ctx.act.approve = (el) => { const a = app(el); a.status = "approved"; db.save(); db.log(me.name, `Approved admission application ${a.id}`); ctx.refresh(); };
    ctx.act.reject = (el) => { const a = app(el); a.status = "rejected"; db.save(); db.log(me.name, `Rejected admission application ${a.id}`); ctx.refresh(); };
    ctx.act.enroll = (el) => {
      const a = app(el); const n = d.students.filter((s) => s.dept === a.dept).length + 1;
      const s = { id: uid("S"), roll: `DAE-${a.dept}-26${String(1000 + n).padStart(4, "0")}`, name: a.name, dept: a.dept, semester: 1, section: "A", status: "active", phone: a.phone, email: "", guardian: "", enrolled: G.today() };
      d.students.push(s); d.fees[s.id] = [{ term: "Semester 1 (current)", amount: 17500, status: "Pending" }]; a.status = "enrolled"; db.save(); db.log(me.name, `Enrolled ${a.name} (${s.roll})`); toast(`Enrolled as ${s.roll}.`, "ok"); ctx.refresh();
    };
  }

  /* ------------------------------ Settings ------------------------------ */
  function settings(view, ctx) {
    const d = db.all();
    const perms = [["teacherMarkAttendance", "Teachers can mark attendance", "When off, the attendance page is locked for teachers."], ["teacherUploadMarks", "Teachers can enter marks", "When off, marks entry is locked for teachers."], ["resultsNeedApproval", "Results need admin approval", "Teacher-submitted marks stay hidden from students until you approve them."], ["studentViewResults", "Students can view results", "Hide the results page from all students (e.g. during moderation)."], ["studentViewAttendance", "Students can view attendance", "Hide attendance from student dashboards."]];
    view.innerHTML = head("Settings", "Permissions, staff accounts, activity log and backups.") + `<div class="grid grid-cols-1 gap-4 md:grid-cols-2 items-start">
      <div class="card"><div class="card-h"><h3>Permissions</h3></div><div class="card-b">${perms.map(([k, t, s]) => `<div class="switch"><div><b>${t}</b><small>${s}</small></div><input type="checkbox" class="toggle" data-change="perm" data-key="${k}" ${d.settings[k] ? "checked" : ""} aria-label="${esc(t)}"></div>`).join("")}</div></div>
      <div class="card"><div class="card-h"><h3>Admin &amp; staff accounts</h3><button class="btn sm" data-act="add-staff">${icon("plus")}Add</button></div>${table([{ h: "Name", f: (u) => userCell(u.name, u.role + " · " + u.empId) }, { h: "Status", f: (u) => statusBadge(u.status) }, { h: "", cls: "acts", f: (u) => u.empId === session.id ? '<span class="s text-muted">You</span>' : `<button class="btn sm" data-act="toggle-staff" data-id="${esc(u.id)}">${u.status === "active" ? "Suspend" : "Restore"}</button>` }], d.staff)}</div>
      <div class="card"><div class="card-h"><h3>Backup &amp; restore</h3></div><div class="card-b"><p class="mt-0 text-steel">Data in this demo lives in this browser. Export a backup file regularly; import it to restore.</p><div class="actions"><button class="btn primary" data-act="export">${icon("download")}Export backup</button><label class="btn">Import backup<input type="file" accept="application/json" data-change="import" hidden></label><button class="btn danger" data-act="reset">Reset demo data</button></div></div></div>
      <div class="card"><div class="card-h"><h3>System activity</h3></div><div class="card-b flush"><ul class="list">${d.activity.slice(0, 12).map((l) => `<li><div><div class="t">${esc(l.text)}</div><div class="s">${esc(l.who)}</div></div><span class="s">${timeAgo(l.ts)}</span></li>`).join("")}</ul></div></div></div>`;
    ctx.act.perm = (el) => { d.settings[el.dataset.key] = el.checked; db.save(); db.log(me.name, `Changed permission “${el.getAttribute("aria-label")}” to ${el.checked ? "on" : "off"}`); toast("Permission updated.", "ok"); };
    ctx.act["add-staff"] = () => modal({ title: "Add admin / staff account", fields: [{ name: "name", label: "Name", required: true, span: true }, { name: "role", label: "Role", type: "select", options: ["Registrar", "Exam cell", "Admin", "Accounts"] }, { name: "empId", label: "Staff ID", required: true, placeholder: "GCT-ADM-0XX" }, { name: "email", label: "Email", type: "email", span: true }], onSubmit: (v) => { d.staff.push({ id: uid("U"), status: "active", ...v }); db.save(); db.log(me.name, `Added staff account ${v.name}`); ctx.refresh(); } });
    ctx.act["toggle-staff"] = (el) => { const u = d.staff.find((x) => x.id === el.dataset.id); u.status = u.status === "active" ? "suspended" : "active"; db.save(); db.log(me.name, `${u.status === "active" ? "Restored" : "Suspended"} staff account ${u.name}`); ctx.refresh(); };
    ctx.act.export = () => { const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })); const a = document.createElement("a"); a.href = url; a.download = `gct-backup-${G.today()}.json`; a.click(); URL.revokeObjectURL(url); db.log(me.name, "Exported a backup"); toast("Backup downloaded.", "ok"); };
    ctx.act.import = (el) => { const f = el.files[0]; if (!f) return; f.text().then((t) => { const obj = JSON.parse(t); if (!obj.students || !obj.courses) throw new Error("bad"); db.replace(obj); db.log(me.name, "Restored data from backup"); toast("Backup restored.", "ok"); ctx.refresh(); }).catch(() => toast("That file is not a valid backup.", "err")); };
    ctx.act.reset = () => confirmBox("Reset ALL data back to the demo set? This cannot be undone.", () => { db.reset(); toast("Demo data restored."); ctx.refresh(); }, "Reset");
  }

  /* ------------------------------ Mount ------------------------------ */
  G.mount({
    role: "admin", session, user: me, subtitle: me.role || "Administrator", nav,
    panels: { overview, students, teachers, departments, courses, attendance, results, notices, admissions, settings },
    onRender: (ctx) => { ctx.setBadge("results", new Set(pendingResults().map((m) => m.courseId)).size); ctx.setBadge("admissions", pendingApps().length); },
  });
})();
