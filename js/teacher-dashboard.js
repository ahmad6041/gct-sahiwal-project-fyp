/* GCT Sahiwal — Teacher dashboard */
(function () {
  "use strict";
  const G = window.GCT;
  const { esc, db, icon, badge, statusBadge, table, userCell, pctBar, statCard, modal, toast, fmtDate, uid, deptName, courseById, gradeOf } = G;

  const session = G.requireRole("teacher");
  if (!session) return;
  const me = G.resolveUser(session);
  
const myCourses = () =>
  db.all().courses.filter(c =>
    String(c.teacherId || c.teacher || "") === String(me.id)
  );

  const todayIdx = () => (new Date().getDay() + 6) % 7;
  const hashParam = (k) => new URLSearchParams((location.hash.split("?")[1] || "")).get(k);
  const head = (t, s, a) => `<div class="page-head"><div><h2>${esc(t)}</h2>${s ? `<p>${esc(s)}</p>` : ""}</div><div class="actions">${a || ""}</div></div>`;
  const locked = (msg) => `<div class="banner">${esc(msg)}</div>`;
  const courseSelect = (cur, act) => `<select class="input" data-change="${act}" aria-label="Choose course">${myCourses().map((c) => `<option value="${esc(c.id)}" ${c.id === cur ? "selected" : ""}>${esc(c.name)} — ${esc(c.dept === "ALL" ? "All depts" : c.dept)}</option>`).join("")}</select>`;
  const noCourses = () => `<div class="card">${G.empty("No subjects are assigned to you yet. Ask the administrator to assign subjects.")}</div>`;
  const avgAtt = (c) => { let t = 0, a = 0; db.all().attendance.filter((x) => x.courseId === c.id).forEach((x) => Object.values(x.marks).forEach((m) => { t++; if (m !== "A") a++; })); return t ? Math.round((a / t) * 100) : null; };
  const myTimetable = () => { const ids = new Set(myCourses().map((c) => c.id)); const seen = new Set(); return db.all().timetable.filter((e) => ids.has(e.courseId)).filter((e) => { const k = e.day + "-" + e.slot + "-" + e.courseId; if (seen.has(k)) return false; seen.add(k); return true; }); };
  const nav = [
    { id: "overview", label: "Dashboard", icon: "grid" },
    { id: "classes", label: "My classes", icon: "book" },
    { id: "attendance", label: "Mark attendance", icon: "check" },
    { id: "marks", label: "Enter marks", icon: "clip" },
    { id: "timetable", label: "Timetable", icon: "calendar" },
    { id: "notices", label: "Notices", icon: "mail" },
    { id: "profile", label: "My profile", icon: "user" },
  ];

  function overview(view) {
    const d = db.all(), cs = myCourses();
    const students = new Set(); cs.forEach((c) => G.rosterFor(c).forEach((s) => students.add(s.id)));
    const todays = myTimetable().filter((e) => e.day === todayIdx()).sort((a, b) => a.slot - b.slot);
    const pend = d.marks.filter((m) => cs.some((c) => c.id === m.courseId) && m.status === "draft").length;
    const h = new Date().getHours();
    view.innerHTML = `
      <div class="hero"><div><h2>${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${esc(me.name)}</h2><p>${esc(deptName(me.dept))} · ${esc(me.empId)}</p></div><span class="chip">${todays.length ? todays.length + " class" + (todays.length > 1 ? "es" : "") + " today" : "No classes today"}</span></div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">${statCard("book", cs.length, "Subjects taught", "green")}${statCard("cap", students.size, "Students")}${statCard("calendar", todays.length, "Classes today")}${statCard("clip", pend, "Marks still to enter", pend ? "amber" : "green")}</div>
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div class="grid gap-4">
          <div class="card"><div class="card-h"><h3>Today's schedule</h3><a href="#timetable">Full timetable</a></div><div class="card-b flush"><ul class="list">${todays.map((e) => { const c = courseById(e.courseId); return `<li><div><div class="t">${esc(c.name)}</div><div class="s">${G.SLOTS[e.slot]} · ${esc(e.room)} · ${esc(e.dept)}</div></div><a href="#attendance?c=${esc(c.id)}">Mark attendance</a></li>`; }).join("") || `<li><span class="s">Nothing scheduled today.</span></li>`}</ul></div></div>
          <div class="card"><div class="card-h"><h3>My classes</h3><a href="#classes">All</a></div>${table([{ h: "Subject", f: (c) => `<b>${esc(c.name)}</b><br><small class="text-muted">${esc(c.code)}</small>` }, { h: "Students", cls: "num", f: (c) => G.rosterFor(c).length }, { h: "Attendance", f: (c) => pctBar(avgAtt(c)) }], cs, "No subjects assigned.")}</div>
        </div>
        <div class="card self-start"><div class="card-h"><h3>Latest notices</h3><a href="#notices">All</a></div><div class="card-b flush">${G.noticeList(G.noticesFor("teacher").slice(0, 3))}</div></div>
      </div>`;
  }

  function classes(view, ctx) {
    const cs = myCourses();
    view.innerHTML = head("My classes", "Subjects assigned to you this semester.") + (cs.length ? `<div class="grid grid-cols-1 gap-4 md:grid-cols-2">${cs.map((c) => `<div class="card"><div class="card-h"><h3>${esc(c.name)}</h3>${badge(c.code)}</div><div class="card-b"><dl class="kv"><dt>Department</dt><dd>${c.dept === "ALL" ? "All departments" : esc(deptName(c.dept))}</dd><dt>Students</dt><dd>${G.rosterFor(c).length}</dd><dt>Attendance</dt><dd>${pctBar(avgAtt(c))}</dd></dl><div class="actions mt-3.5"><button class="btn sm" data-act="roster" data-id="${esc(c.id)}">Student list</button><a class="btn sm" href="#attendance?c=${esc(c.id)}">Attendance</a><a class="btn sm" href="#marks?c=${esc(c.id)}">Marks</a></div></div></div>`).join("")}</div>` : noCourses());
    ctx.act.roster = (el) => { const c = courseById(el.dataset.id); modal({ title: c.name + " — students", wide: true, html: table([{ h: "Student", f: (s) => userCell(s.name, s.roll) }, { h: "Dept", f: (s) => esc(s.dept) }, { h: "Attendance", f: (s) => pctBar(G.attendanceOf(s.id, c.id).pct) }], G.rosterFor(c)) }); };
  }

  function attendance(view, ctx) {
    const d = db.all(), cs = myCourses();
    if (!cs.length) { view.innerHTML = head("Mark attendance") + noCourses(); return; }
    if (!d.settings.teacherMarkAttendance) { view.innerHTML = head("Mark attendance") + locked("The administrator has turned off attendance marking for teachers."); return; }
    const st = { c: cs.some((c) => c.id === hashParam("c")) ? hashParam("c") : cs[0].id, date: G.today(), marks: {} };
    view.innerHTML = head("Mark attendance", "Choose a class and date, mark each student, then save.") + `<div class="card"><div class="toolbar">${courseSelect(st.c, "course")}<input class="input" type="date" data-change="date" value="${st.date}" max="${st.date}" aria-label="Date"><button class="btn" data-act="allp">All present</button><span class="sp flex-1"></span><button class="btn primary" data-act="save">Save attendance</button></div><div id="roster"></div></div><div class="card mt-4"><div class="card-h"><h3>Recent sessions</h3></div><div id="hist"></div></div>`;
    const load = () => {
      const c = courseById(st.c), rec = d.attendance.find((a) => a.courseId === st.c && a.date === st.date);
      st.marks = {}; G.rosterFor(c).forEach((s) => { st.marks[s.id] = rec && rec.marks[s.id] ? rec.marks[s.id] : "P"; });
      draw();
    };
    const seg = (id, v) => `<div class="seg" role="group" aria-label="Attendance">${[["P", "p", "Present"], ["A", "a", "Absent"], ["L", "l", "Late"]].map(([k, cls, t]) => `<button type="button" class="${cls}" data-act="mark" data-id="${esc(id)}" data-v="${k}" aria-pressed="${v === k}" title="${t}">${k}</button>`).join("")}</div>`;
    const draw = () => {
      const c = courseById(st.c), roster = G.rosterFor(c);
      const cnt = { P: 0, A: 0, L: 0 }; Object.values(st.marks).forEach((v) => cnt[v]++);
      G.$("#roster").innerHTML = table([{ h: "Roll no.", f: (s) => esc(s.roll) }, { h: "Student", f: (s) => userCell(s.name, s.dept) }, { h: "Overall", f: (s) => pctBar(G.attendanceOf(s.id, c.id).pct) }, { h: `Present ${cnt.P} · Absent ${cnt.A} · Late ${cnt.L}`, cls: "acts", f: (s) => seg(s.id, st.marks[s.id]) }], roster, "No students in this class.");
      const sessions = d.attendance.filter((a) => a.courseId === st.c).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
      G.$("#hist").innerHTML = table([{ h: "Date", f: (a) => fmtDate(a.date) }, { h: "Present", cls: "num", f: (a) => Object.values(a.marks).filter((m) => m !== "A").length }, { h: "Absent", cls: "num", f: (a) => Object.values(a.marks).filter((m) => m === "A").length }, { h: "", cls: "acts", f: (a) => `<button class="btn sm" data-act="open" data-date="${esc(a.date)}">Edit</button>` }], sessions, "No sessions recorded yet.");
    };
    ctx.act.course = (el) => { st.c = el.value; load(); };
    ctx.act.date = (el) => { st.date = el.value || G.today(); load(); };
    ctx.act.mark = (el) => { st.marks[el.dataset.id] = el.dataset.v; draw(); };
    ctx.act.allp = () => { Object.keys(st.marks).forEach((k) => (st.marks[k] = "P")); draw(); };
    ctx.act.open = (el) => { st.date = el.dataset.date; G.$('[data-change="date"]').value = st.date; load(); };
    ctx.act.save = () => {
      const c = courseById(st.c); let rec = d.attendance.find((a) => a.courseId === st.c && a.date === st.date);
      if (rec) rec.marks = { ...st.marks }; else d.attendance.push({ id: uid("att"), courseId: st.c, date: st.date, marks: { ...st.marks } });
      db.save(); db.log(me.name, `Marked attendance for ${c.name}`); toast("Attendance saved for " + fmtDate(st.date), "ok"); draw();
    };
    load();
  }

  function marks(view, ctx) {
    const d = db.all(), cs = myCourses();
    if (!cs.length) { view.innerHTML = head("Enter marks") + noCourses(); return; }
    if (!d.settings.teacherUploadMarks) { view.innerHTML = head("Enter marks") + locked("The administrator has turned off marks entry for teachers."); return; }
    const st = { c: cs.some((c) => c.id === hashParam("c")) ? hashParam("c") : cs[0].id };
    view.innerHTML = head("Enter marks", d.settings.resultsNeedApproval ? "Mid /30 and Final /70. Submitted marks go to the administrator for approval before students can see them." : "Mid /30 and Final /70. Submitted marks are published to students immediately.") + `<div class="card"><div class="toolbar">${courseSelect(st.c, "course")}<span class="flex-1"></span><button class="btn" data-act="draft">Save draft</button><button class="btn primary" data-act="submit">Submit for ${d.settings.resultsNeedApproval ? "approval" : "publishing"}</button></div><div id="tbl"></div></div>`;
    const rowFor = (cid, sid) => { let m = d.marks.find((x) => x.courseId === cid && x.studentId === sid); if (!m) { m = { id: uid("m"), courseId: cid, studentId: sid, mid: 0, final: null, status: "draft" }; d.marks.push(m); } return m; };
    const draw = () => {
      const c = courseById(st.c);
      G.$("#tbl").innerHTML = table([{ h: "Student", f: (s) => userCell(s.name, s.roll) },
        { h: "Mid /30", cls: "num", f: (s) => { const m = rowFor(c.id, s.id); const ro = m.status !== "draft"; return `<input class="input marks-in" type="number" min="0" max="30" data-m="mid" data-sid="${esc(s.id)}" value="${m.mid ?? ""}" ${ro ? "disabled" : ""} aria-label="Mid marks for ${esc(s.name)}">`; } },
        { h: "Final /70", cls: "num", f: (s) => { const m = rowFor(c.id, s.id); const ro = m.status !== "draft"; return `<input class="input marks-in" type="number" min="0" max="70" data-m="final" data-sid="${esc(s.id)}" value="${m.final ?? ""}" ${ro ? "disabled" : ""} aria-label="Final marks for ${esc(s.name)}">`; } },
        { h: "Total", cls: "num", f: (s) => { const m = rowFor(c.id, s.id); return m.final === null || m.final === "" ? "—" : `${m.mid + m.final} (${gradeOf(m.mid + m.final)})`; } },
        { h: "Status", f: (s) => { const m = rowFor(c.id, s.id); return m.status === "pending" ? badge("Awaiting approval", "amber") : m.status === "approved" ? badge("Published", "green") : badge("Draft", "grey"); } }], G.rosterFor(c), "No students in this class.");
    };
    // read inputs into the store (only drafts are editable)
    const collect = () => {
      let bad = false;
      G.$$("#tbl input[data-m]").forEach((i) => {
        if (i.disabled) return; const m = rowFor(st.c, i.dataset.sid); const max = i.dataset.m === "mid" ? 30 : 70;
        if (i.value === "") { m[i.dataset.m] = i.dataset.m === "mid" ? 0 : null; return; }
        const v = Number(i.value); if (!(v >= 0 && v <= max)) { bad = true; i.style.borderColor = "var(--red)"; return; } i.style.borderColor = ""; m[i.dataset.m] = v;
      });
      return !bad;
    };
    ctx.act.course = (el) => { st.c = el.value; draw(); };
    ctx.act.draft = () => { if (!collect()) return toast("Some marks are outside the allowed range.", "err"); db.save(); toast("Draft saved.", "ok"); draw(); };
    ctx.act.submit = () => {
      if (!collect()) return toast("Some marks are outside the allowed range.", "err");
      const rows = G.rosterFor(courseById(st.c)).map((s) => rowFor(st.c, s.id)).filter((m) => m.status === "draft");
      if (rows.some((m) => m.final === null)) return toast("Enter final marks for every student before submitting.", "err");
      if (!rows.length) return toast("Nothing left to submit for this course.");
      const next = d.settings.resultsNeedApproval ? "pending" : "approved"; rows.forEach((m) => (m.status = next));
      db.save(); db.log(me.name, `Submitted marks for ${courseById(st.c).name}`); toast(next === "pending" ? "Submitted to the administrator for approval." : "Results published.", "ok"); draw();
    };
    draw();
  }

  function timetable(view) {
    view.innerHTML = head("Timetable", "Your weekly teaching schedule.") + `<div class="card">${G.timetableGrid(myTimetable())}</div>`;
  }

  
function notices(view, ctx) {
  const getAllNotices = () => {
    const combined = [
      ...G.noticesFor("teacher"),
      ...db.all().notices
    ];

    return Array.from(
      new Map(
        combined.map(n => [String(n.id), n])
      ).values()
    ).sort((a, b) =>
      String(b.date || b.created_at || "")
        .localeCompare(String(a.date || a.created_at || ""))
    );
  };

  const render = () => {
    const allNotices = getAllNotices();

    view.innerHTML =
      head(
        "Notices",
        "All college announcements. Edit or delete notices.",
        `<button class="btn primary" data-act="post">
          ${icon("plus")} Notice to students
        </button>`
      ) +
      `<div class="card">
        ${
          allNotices.length
            ? allNotices.map(n => `
                <div class="notice-card">
                  <div class="flex items-center gap-2 flex-wrap">
                    <h3>${esc(n.title)}</h3>

                    ${
                      n.priority === "high"
                        ? badge("Important", "amber")
                        : ""
                    }

                    ${badge(
                      n.audience === "all"
                        ? "Everyone"
                        : ["student", "students"].includes(n.audience)
                          ? "Students"
                          : "Teachers"
                    )}
                  </div>

                  <p class="mt-2">${esc(n.body)}</p>

                  <div class="meta mt-2">
                    ${fmtDate(n.date || n.created_at)}
                    · by ${esc(n.by || n.author || "GCT Admin")}
                  </div>

                  <div class="actions mt-3">
                    <button
                      type="button"
                      class="btn sm"
                      data-act="edit-notice"
                      data-id="${esc(n.id)}"
                    >
                      ${icon("edit")} Edit
                    </button>

                    <button
                      type="button"
                      class="btn sm danger"
                      data-act="delete-notice"
                      data-id="${esc(n.id)}"
                    >
                      ${icon("trash")} Delete
                    </button>
                  </div>
                </div>
              `).join("")
            : G.empty("No notices available.")
        }
      </div>`;
  };

  // Post a new notice.
  ctx.act.post = () => {
    modal({
      title: "Post notice to students",
      fields: [
        {
          name: "title",
          label: "Title",
          required: true,
          span: true
        },
        {
          name: "body",
          label: "Message",
          type: "textarea",
          required: true,
          span: true
        }
      ],
      submit: "Post notice",
      onSubmit: v => {
        const title = v.title.trim();
        const body = v.body.trim();

        if (!title || !body) {
          return toast("Please enter the title and message.", "err");
        }

        db.all().notices.unshift({
          id: uid("N"),
          title,
          body,
          audience: "students",
          priority: "normal",
          date: G.today(),
          by: me.name,
          createdBy: me.id
        });

        db.save();
        db.log(me.name, `Posted notice "${title}"`);

        toast("Notice posted successfully.", "ok");
        render();
      }
    });
  };

  // Edit any notice currently available in the local dashboard store.
  ctx.act["edit-notice"] = el => {
    const notice = db.all().notices.find(
      n => String(n.id) === String(el.dataset.id)
    );

    if (!notice) {
      return toast(
        "This notice is not available in the local store. Backend editing is required.",
        "err"
      );
    }

    modal({
      title: "Edit notice",
      fields: [
        {
          name: "title",
          label: "Title",
          value: notice.title,
          required: true,
          span: true
        },
        {
          name: "body",
          label: "Message",
          type: "textarea",
          value: notice.body,
          required: true,
          span: true
        }
      ],
      submit: "Save changes",
      onSubmit: v => {
        const title = v.title.trim();
        const body = v.body.trim();

        if (!title || !body) {
          return toast("Please enter the title and message.", "err");
        }

        notice.title = title;
        notice.body = body;
        notice.date = G.today();

        db.save();
        db.log(me.name, `Edited notice "${title}"`);

        toast("Notice updated successfully.", "ok");
        render();
      }
    });
  };

  // Delete any notice currently available in the local dashboard store.
  ctx.act["delete-notice"] = el => {
    const notices = db.all().notices;

    const index = notices.findIndex(
      n => String(n.id) === String(el.dataset.id)
    );

    if (index === -1) {
      return toast(
        "This notice is not available in the local store. Backend deletion is required.",
        "err"
      );
    }

    const notice = notices[index];

    if (!window.confirm(`Delete "${notice.title}"?`)) {
      return;
    }

    notices.splice(index, 1);

    db.save();
    db.log(me.name, `Deleted notice "${notice.title}"`);

    toast("Notice deleted successfully.", "ok");
    render();
  };

  render();
}


  function profile(view, ctx) {
    view.innerHTML = head("My profile", "", `<button class="btn" data-act="edit">Edit contact details</button>`) + `<div class="card"><div class="card-b flex gap-[22px] flex-wrap"><span class="avatar lg">${esc(G.initials(me.name))}</span><dl class="kv flex-1 min-w-[260px]"><dt>Name</dt><dd>${esc(me.name)}</dd><dt>Employee ID</dt><dd>${esc(me.empId)}</dd><dt>Department</dt><dd>${esc(deptName(me.dept))}</dd><dt>Qualification</dt><dd>${esc(me.qualification || "—")}</dd><dt>Email</dt><dd>${esc(me.email || "—")}</dd><dt>Phone</dt><dd>${esc(me.phone || "—")}</dd><dt>Joined</dt><dd>${fmtDate(me.joined)}</dd></dl></div></div>`;
    ctx.act.edit = () => modal({ title: "Edit contact details", fields: [{ name: "phone", label: "Phone", value: me.phone, span: true }], onSubmit: (v) => { me.phone = v.phone; db.save(); toast("Saved.", "ok"); ctx.refresh(); } });
  }

  G.mount({ role: "teacher", session, user: me, subtitle: me.empId, nav, panels: { overview, classes, attendance, marks, timetable, notices, profile } });
})();
