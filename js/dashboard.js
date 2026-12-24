/* ==========================================================================
   GCT Sahiwal — shared dashboard core
   Session guard, local data store (seeded), UI helpers, app shell.
   DEMO ONLY: all data and role checks run in this browser. This is not secure
   authentication and must not be used for real student or staff records.
   ========================================================================== */
(function () {
  "use strict";

  const DB_KEY = "gct-db-v1";
  const SESSION_KEY = "gct-session";
  const SEEN_KEY = "gct-notices-seen";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p) => p + "-" + Math.random().toString(36).slice(2, 8);
  const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = () => isoLocal(new Date());
  const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? "—" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); };
  const initials = (n) => String(n || "?").replace(/^(Dr|Mr|Ms|Mrs|Engr)\.?\s+/i, "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  /* ------------------------------ Icons ------------------------------ */
  const P = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 010 6.6M18 14.8c2 .6 3.3 2.3 3.6 5.2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
    building: '<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M9 9h.01M15 9h.01M9 13h.01M15 13h.01"/>',
    book: '<path d="M4 5h11a3 3 0 013 3v11H7a3 3 0 01-3-3z"/><path d="M4 5v13"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clip: '<path d="M9 3h6a1 1 0 011 1v2H8V4a1 1 0 011-1z"/><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 13l2 2 4-4"/>',
    bell: '<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8z"/><path d="M10 20a2 2 0 004 0"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 00-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 00-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 002 1.2l.4 2.7h4l.4-2.7a7 7 0 002-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    dollar: '<path d="M12 2v20M17 6.5C16 5 14.3 4.2 12 4.2c-2.8 0-4.5 1.3-4.5 3.1 0 4.7 9.5 2.3 9.5 7 0 1.8-1.8 3.4-5 3.4-2.5 0-4.4-.9-5.5-2.6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    download: '<path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  };
  const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.grid}</svg>`;

  /* ------------------------------ Seed data ------------------------------ */
  function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const DEPTS = [
    { id: "CS", name: "Computer Science", program: "DAE-CS", hod: "Dr. Imran Farooq" },
    { id: "ELEC", name: "Electrical Technology", program: "DAE-ELEC", hod: "Ms. Sana Yousaf" },
    { id: "MECH", name: "Mechanical Technology", program: "DAE-MECH", hod: "Mr. Bilal Ahmed" },
    { id: "CIVIL", name: "Civil Technology", program: "DAE-CIVIL", hod: "Mr. Faisal Raza" },
    { id: "ELECTRONICS", name: "Electronics Technology", program: "DAE-ELECTRONICS", hod: "Ms. Ayesha Malik" },
    { id: "TEXTILE", name: "Textile Technology", program: "DAE-TEXTILE", hod: "Mr. Usman Tariq" },
  ];

  const SLOTS = ["08:30 – 10:00", "10:15 – 11:45", "12:00 – 13:30"];
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  function seed() {
    const r = rng(2026);
    const pick = (a) => a[Math.floor(r() * a.length)];

    const teachers = [
      ["T-001", "Dr. Imran Farooq", "CS", "GCT-STF-001"], ["T-002", "Ms. Sana Yousaf", "ELEC", "GCT-STF-002"],
      ["T-003", "Mr. Bilal Ahmed", "MECH", "GCT-STF-003"], ["T-004", "Mr. Faisal Raza", "CIVIL", "GCT-STF-004"],
      ["T-005", "Ms. Ayesha Malik", "ELECTRONICS", "GCT-STF-005"], ["T-006", "Mr. Usman Tariq", "TEXTILE", "GCT-STF-006"],
      ["T-007", "Sir Naveed", "CS", "GCT-STF-014"], ["T-008", "Ms. Nadia Rehman", "CS", "GCT-STF-021"],
    ].map(([id, name, dept, empId]) => ({
      id, name, dept, empId, status: "active", qualification: dept === "CS" && id === "T-001" ? "PhD Computer Engineering" : "BSc / MSc Engineering",
      email: name.toLowerCase().replace(/^(dr|mr|ms)\.\s+/, "").replace(/\s+/g, ".") + "@gct-sahiwal.edu.pk", phone: "0300-" + (1000000 + Math.floor(r() * 8999999)), joined: "20" + (10 + Math.floor(r() * 14)) + "-0" + (1 + Math.floor(r() * 8)) + "-15",
    }));

    const courseDef = {
      CS: [["Digital Logic Design", "T-007"], ["Data Structures (C++)", "T-007"], ["Database Systems", "T-001"]],
      ELEC: [["Electrical Machines", "T-002"], ["Power Systems", "T-002"], ["Circuit Analysis", "T-002"]],
      MECH: [["Thermodynamics", "T-003"], ["Machine Design", "T-003"], ["CAD Drafting", "T-003"]],
      CIVIL: [["Surveying", "T-004"], ["Structural Drafting", "T-004"], ["Materials Testing", "T-004"]],
      ELECTRONICS: [["Analog Electronics", "T-005"], ["Embedded Systems", "T-005"], ["Instrumentation", "T-005"]],
      TEXTILE: [["Yarn Manufacturing", "T-006"], ["Fabric Technology", "T-006"], ["Textile Testing", "T-006"]],
    };
    const courses = [];
    DEPTS.forEach((d) => courseDef[d.id].forEach(([name, t], i) => courses.push({ id: `${d.id}-${i + 1}`, code: `${d.id.slice(0, 3)}-${301 + i}`, name, dept: d.id, semester: 4, credits: 3, teacherId: t })));
    courses.push({ id: "ALL-1", code: "MAT-301", name: "Applied Mathematics-III", dept: "ALL", semester: 4, credits: 3, teacherId: "T-008" });
    courses.push({ id: "ALL-2", code: "WSP-302", name: "Workshop Practice", dept: "ALL", semester: 4, credits: 2, teacherId: "T-008" });

    const names = ["Ali Abbas", "Hassan Raza", "Usman Ghani", "Zain Ul Abideen", "Bilal Hussain", "Ahsan Iqbal", "Talha Mehmood", "Farhan Ali", "Saad Ahmed", "Hamid Nawaz", "Kashif Javed", "Adeel Anwar", "Moiz Khan", "Rehan Sharif", "Danish Aslam", "Shahzaib Tariq", "Umair Saleem", "Waqas Butt", "Junaid Akram", "Faizan Rafique", "Imtiaz Hussain", "Noman Yaqoob", "Haseeb Ullah", "Arslan Cheema", "Talal Younas", "Owais Qureshi", "Yasir Mahmood", "Shoaib Malik", "Rizwan Ahmad", "Furqan Ali", "Haider Zaman", "Mudassir Khan", "Tayyab Ejaz", "Abdullah Riaz", "Sohaib Nadeem", "Awais Karim"];
    const students = names.map((name, i) => {
      const d = DEPTS[i % 6];
      const roll = i === 0 ? "DAE-CS-231045" : `DAE-${d.id}-23${String(1000 + i * 7).padStart(4, "0")}`.slice(0, 18);
      return { id: "S-" + String(i + 1).padStart(3, "0"), roll, name, dept: d.id, semester: 4, section: i % 12 < 6 ? "A" : "B", status: "active", phone: "03" + (10 + Math.floor(r() * 40)) + "-" + (1000000 + Math.floor(r() * 8999999)), email: name.toLowerCase().replace(/\s+/g, ".") + "@student.gct-sahiwal.edu.pk", guardian: "Mr. " + name.split(" ").slice(-1)[0], enrolled: "2023-09-01" };
    });
    students[0].email = "ali.abbas@student.gct-sahiwal.edu.pk";

    // attendance: 12 sessions per course, ending last week
    const attendance = [];
    const tendency = {};
    students.forEach((s) => { tendency[s.id] = 0.72 + r() * 0.27; });
    tendency["S-001"] = 0.93;
    const base = new Date(); base.setDate(base.getDate() - 3);
    courses.forEach((c) => {
      const roster = students.filter((s) => c.dept === "ALL" || s.dept === c.dept);
      for (let k = 0; k < 12; k++) {
        const dt = new Date(base); dt.setDate(base.getDate() - k * 2 - (c.id.length % 2));
        const marks = {};
        roster.forEach((s) => { const x = r(); marks[s.id] = x < tendency[s.id] ? "P" : x < tendency[s.id] + 0.03 ? "L" : "A"; });
        attendance.push({ id: uid("att"), courseId: c.id, date: offsetDay(Math.round((dt - new Date()) / 864e5)), marks });
      }
    });

    // marks: mid for all (approved); final approved for demo student, pending for some
    const marks = [];
    courses.forEach((c) => {
      students.filter((s) => c.dept === "ALL" || s.dept === c.dept).forEach((s) => {
        const mid = Math.round(18 + r() * 12);
        let fin = null, status = "approved";
        if (s.id === "S-001") fin = Math.round(46 + r() * 22);
        else if (c.teacherId === "T-007" && c.id !== "CS-1") { fin = Math.round(38 + r() * 30); status = "pending"; }
        else if (r() < 0.45) fin = Math.round(36 + r() * 32);
        marks.push({ id: uid("m"), courseId: c.id, studentId: s.id, mid, final: fin, status: fin === null ? "draft" : status });
      });
    });
    // make demo student's finals fixed to match old demo portal feel
    const fixed = { "CS-1": [27, 58], "CS-2": [29, 63], "CS-3": [24, 49], "ALL-1": [24, 49], "ALL-2": [28, 60] };
    marks.filter((m) => m.studentId === "S-001").forEach((m) => { if (fixed[m.courseId]) { m.mid = fixed[m.courseId][0]; m.final = fixed[m.courseId][1]; m.status = "approved"; } });

    // timetable per dept
    const timetable = [];
    DEPTS.forEach((d) => {
      const cs = courses.filter((c) => c.dept === d.id || c.dept === "ALL");
      DAYS.forEach((_, di) => SLOTS.forEach((_, si) => {
        if ((di + si) % 4 === 3) return; // some free slots
        const c = cs[(di * 3 + si) % cs.length];
        timetable.push({ dept: d.id, day: di, slot: si, courseId: c.id, room: (c.name.match(/Lab|Drafting|Practice|Testing/) ? "Lab " : "Room ") + (101 + ((di + si * 2) % 9)) });
      }));
    });

    const exams = [
      { id: "E-1", title: "Final Term — Applied Mathematics-III", courseId: "ALL-1", date: offsetDay(18), time: "09:00", room: "Exam Hall A" },
      { id: "E-2", title: "Final Term — Workshop Practice (Practical)", courseId: "ALL-2", date: offsetDay(20), time: "09:00", room: "Workshop" },
      { id: "E-3", title: "Final Term — Digital Logic Design", courseId: "CS-1", date: offsetDay(22), time: "09:00", room: "Exam Hall B" },
      { id: "E-4", title: "Final Term — Data Structures (C++)", courseId: "CS-2", date: offsetDay(25), time: "09:00", room: "Computer Lab 1" },
    ];

    const notices = [
      { id: "N-1", title: "Semester exam date sheet issued", body: "The date sheet for end-semester examinations is now available. Roll number slips can be collected from the exam cell.", audience: "all", priority: "high", date: offsetDay(-3), by: "Administrator" },
      { id: "N-2", title: "TEVTA merit scholarship applications", body: "Students with CGPA above 3.5 may apply for the TEVTA merit-based fee waiver through the student portal before the deadline.", audience: "students", priority: "normal", date: offsetDay(-6), by: "Administrator" },
      { id: "N-3", title: "Faculty meeting — Thursday 10:00 AM", body: "All teaching staff are requested to attend the monthly meeting in the conference room. Bring semester progress reports.", audience: "teachers", priority: "normal", date: offsetDay(-2), by: "Administrator" },
      { id: "N-4", title: "TEVTA Job Fair 2026", body: "Final-year students are invited to the annual TEVTA job fair at GCT Sahiwal. Carry your CV and CNIC.", audience: "all", priority: "normal", date: offsetDay(-9), by: "Administrator" },
      { id: "N-5", title: "Fee challan — Semester 4", body: "Semester 4 dues must be cleared before final-term roll number slips are issued.", audience: "students", priority: "high", date: offsetDay(-12), by: "Administrator" },
    ];

    const applications = [
      ["Muhammad Shayan", "CS", 91.4], ["Areeba Fatima", "ELECTRONICS", 88.2], ["Hammad Raza", "MECH", 74.6], ["Sidra Parveen", "TEXTILE", 69.0],
      ["Abubakar Siddiq", "ELEC", 82.3], ["Mehwish Noor", "CS", 85.9], ["Zeeshan Haider", "CIVIL", 71.5], ["Laiba Tariq", "ELECTRONICS", 79.8],
    ].map(([name, dept, pct], i) => ({ id: "A-" + (i + 1), name, dept, matric: pct, date: offsetDay(-(i + 1)), status: i < 4 ? "pending" : i % 2 ? "approved" : "rejected", phone: "0301-" + (2000000 + i * 7311) }));

    const fees = {};
    students.forEach((s, i) => { fees[s.id] = [{ term: "Semester 4 (current)", amount: 18500, status: s.id === "S-001" || i % 3 ? "Pending" : "Paid" }, { term: "Semester 3", amount: 18000, status: "Paid" }, { term: "Semester 2", amount: 18000, status: "Paid" }, { term: "Semester 1", amount: 17500, status: "Paid" }]; });

    const staff = [
      { id: "U-001", name: "Administrator", role: "Super admin", empId: "GCT-ADM-001", email: "admin@gct-sahiwal.edu.pk", status: "active" },
      { id: "U-002", name: "Registrar Office", role: "Registrar", empId: "GCT-ADM-004", email: "registrar@gct-sahiwal.edu.pk", status: "active" },
      { id: "U-003", name: "Exam Controller", role: "Exam cell", empId: "GCT-ADM-007", email: "exams@gct-sahiwal.edu.pk", status: "active" },
    ];

    return {
      version: 1, departments: DEPTS, teachers, students, courses, attendance, marks, timetable, exams, notices, applications, fees, staff,
      settings: { teacherMarkAttendance: true, teacherUploadMarks: true, resultsNeedApproval: true, studentViewResults: true, studentViewAttendance: true, admissionsOpen: true },
      activity: [
        { id: uid("log"), ts: Date.now() - 36e5 * 2, who: "Administrator", text: "Published notice “Semester exam date sheet issued”" },
        { id: uid("log"), ts: Date.now() - 36e5 * 7, who: "Sir Naveed", text: "Marked attendance for Data Structures (C++)" },
        { id: uid("log"), ts: Date.now() - 36e5 * 26, who: "Ms. Nadia Rehman", text: "Submitted marks for Applied Mathematics-III" },
        { id: uid("log"), ts: Date.now() - 36e5 * 30, who: "Administrator", text: "Approved admission application A-6" },
      ],
    };
  }
  function offsetDay(n) { const d = new Date(); d.setDate(d.getDate() + n); const p = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }

  /* ------------------------------ Store ------------------------------ */
  let cache = null;
  const db = {
    all() {
      if (cache) return cache;
      try { const raw = localStorage.getItem(DB_KEY); if (raw) { cache = JSON.parse(raw); return cache; } } catch (e) { /* ignore */ }
      cache = seed(); db.save(); return cache;
    },
    save() { try { localStorage.setItem(DB_KEY, JSON.stringify(cache)); } catch (e) { /* storage unavailable: in-memory only */ } },
    reload() { cache = null; return db.all(); },
    reset() { cache = seed(); db.save(); },
    replace(obj) { cache = obj; db.save(); },
    log(who, text) { const d = db.all(); d.activity.unshift({ id: uid("log"), ts: Date.now(), who, text }); d.activity = d.activity.slice(0, 80); db.save(); },
  };

  /* ------------------------------ Domain helpers ------------------------------ */
  const gradeOf = (t) => (t >= 90 ? "A+" : t >= 80 ? "A" : t >= 70 ? "B+" : t >= 60 ? "B" : t >= 50 ? "C" : "F");
  const pointsOf = (g) => ({ "A+": 4, A: 3.7, "B+": 3.3, B: 3, C: 2, F: 0 }[g] ?? 0);
  const deptName = (id) => (db.all().departments.find((d) => d.id === id) || {}).name || id;
  const courseById = (id) => db.all().courses.find((c) => c.id === id);
  const teacherById = (id) => db.all().teachers.find((t) => t.id === id);
  const studentById = (id) => db.all().students.find((s) => s.id === id);
  const coursesForDept = (dept) => db.all().courses.filter((c) => c.dept === dept || c.dept === "ALL");
  const rosterFor = (course) => db.all().students.filter((s) => s.status !== "removed" && (course.dept === "ALL" || s.dept === course.dept));
  function attendanceOf(studentId, courseId) {
    let total = 0, att = 0;
    db.all().attendance.forEach((a) => { if ((courseId && a.courseId !== courseId) || !(studentId in a.marks)) return; total++; if (a.marks[studentId] !== "A") att++; });
    return { total, att, pct: total ? Math.round((att / total) * 100) : null };
  }
  function matchDept(text) {
    const t = String(text || "").toLowerCase();
    const hit = DEPTS.find((d) => t === d.id.toLowerCase() || t.includes(d.name.split(" ")[0].toLowerCase()) || t.includes(d.program.toLowerCase()));
    return hit ? hit.id : "CS";
  }

  /* ------------------------------ Session ------------------------------ */
  function getSession() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; } }
  async function logout() {
    try {
      if (window.GCTApi) await window.GCTApi.logout();
    } catch (e) {
      console.warn("Server logout could not be confirmed; clearing this browser session.", e);
    } finally {
      try {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem("gct-access-token");
      } catch (e) { /* ignore storage errors */ }
      location.replace("login.html");
    }
  }
  /** Redirects away unless a session with the matching role exists. Returns the session or null. */
  function requireRole(role) {
    const s = getSession();
    if (!s || s.role !== role) {
      location.replace("login.html?role=" + encodeURIComponent(role) + (s ? "&denied=1" : ""));
      return null;
    }
    return s;
  }
  /** Finds (or creates) the local display record for this session. */
  function resolveUser(session) {
    const d = db.all();
    if (session.role === "student") {
      let s = d.students.find((x) => x.roll === session.id || (session.email && x.email === session.email));
      if (!s) { s = { id: uid("S"), roll: session.id, name: session.name || session.id, dept: matchDept(session.dept), semester: 4, section: "A", status: "active", phone: "", email: session.email || "", guardian: "", enrolled: today() }; d.students.push(s); d.fees[s.id] = [{ term: "Semester 4 (current)", amount: 18500, status: "Pending" }]; db.save(); }
      return s;
    }
    if (session.role === "teacher") {
      let t = d.teachers.find((x) => x.empId === session.id || (session.email && x.email === session.email));
      if (!t) { t = { id: uid("T"), name: session.name || session.id, dept: matchDept(session.dept), empId: session.id, status: "active", qualification: "", email: session.email || "", phone: "", joined: today() }; d.teachers.push(t); db.save(); }
      return t;
    }
    const st = d.staff.find((x) => x.empId === session.id || (session.email && x.email === session.email));
    return st || { id: "U-0", name: session.name || "Administrator", role: "Admin", empId: session.id, email: session.email || "", status: "active" };
  }

  /* ------------------------------ UI helpers ------------------------------ */
  function toast(msg, kind) {
    let box = $(".toasts"); if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); document.body.append(box); }
    const t = document.createElement("div"); t.className = "toast " + (kind || ""); t.textContent = msg; box.append(t);
    setTimeout(() => t.remove(), 3600);
  }

  
function modal({ title, html, fields, submit = "Save", cancel = "Cancel", onSubmit, wide }) {
  const back = document.createElement("div");
  back.className = "modal-back";

  const fieldHtml = (fields || []).map((f) => {
    const id = "f-" + f.name;
    const v = f.value ?? "";
    let ctl;

    if (f.type === "select") {
      ctl = `
        <select class="input" id="${id}" name="${f.name}" ${f.required ? "required" : ""}>
          ${f.options.map((o) => {
            const [val, lab] = Array.isArray(o) ? o : [o, o];
            return `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(lab)}</option>`;
          }).join("")}
        </select>`;
    } else if (f.type === "textarea") {
      ctl = `<textarea class="input" id="${id}" name="${f.name}" ${f.required ? "required" : ""}>${esc(v)}</textarea>`;
    } else if (f.type === "file") {
      ctl = `
        <input
          class="input"
          id="${id}"
          name="${f.name}"
          type="file"
          ${f.accept ? `accept="${esc(f.accept)}"` : ""}
          ${f.multiple ? "multiple" : ""}
          ${f.required ? "required" : ""}
        >`;
    } else {
      ctl = `
        <input
          class="input"
          id="${id}"
          name="${f.name}"
          type="${f.type || "text"}"
          value="${esc(v)}"
          ${f.required ? "required" : ""}
          ${f.min !== undefined ? `min="${f.min}"` : ""}
          ${f.max !== undefined ? `max="${f.max}"` : ""}
          ${f.minLength !== undefined ? `minlength="${f.minLength}"` : ""}
          ${f.maxLength !== undefined ? `maxlength="${f.maxLength}"` : ""}
          ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ""}
        >`;
    }

    return `<div class="field ${f.span ? "span2" : ""}">
      <label for="${id}">${esc(f.label)}</label>
      ${ctl}
    </div>`;
  }).join("");

  back.innerHTML = `
    <form class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header>
        <h3>${esc(title)}</h3>
        <button type="button" class="icon-btn" data-close aria-label="Close">✕</button>
      </header>
      <div class="body">
        ${html || ""}
        ${fieldHtml ? `<div class="form-grid">${fieldHtml}</div>` : ""}
      </div>
      <footer>
        ${onSubmit
          ? `<button type="button" class="btn" data-close>${esc(cancel)}</button>
             <button type="submit" class="btn primary">${esc(submit)}</button>`
          : `<button type="button" class="btn primary" data-close>Close</button>`}
      </footer>
    </form>`;

  const close = () => {
    back.remove();
    document.removeEventListener("keydown", esc_);
  };

  const esc_ = (e) => {
    if (e.key === "Escape") close();
  };

  document.addEventListener("keydown", esc_);

  back.addEventListener("click", (e) => {
    if (e.target === back || e.target.closest("[data-close]")) close();
  });

  back.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!onSubmit) return close();

    const submitButton = e.target.querySelector('[type="submit"]');
    const vals = Object.fromEntries(new FormData(e.target).entries());

    // Preserve FileList for file inputs so upload handlers can access all files.
    e.target.querySelectorAll('input[type="file"]').forEach((input) => {
      vals[input.name] = input.files;
    });

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Please wait…";
    }

    try {
      const result = await onSubmit(vals, e.target);
      if (result !== false) close();
    } catch (error) {
      toast(error.message || "The operation could not be completed.", "err");

      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = submit;
      }
    }
  });

  document.body.append(back);

  const first = back.querySelector("input,select,textarea");
  if (first) first.focus();

  return { close, el: back };
}

  const confirmBox = (message, onYes, label = "Confirm") => modal({ title: "Please confirm", html: `<p class="m-0">${esc(message)}</p>`, submit: label, onSubmit: () => { onYes(); } });

  const badge = (text, kind) => `<span class="badge ${kind || ""}">${esc(text)}</span>`;
  const statusBadge = (s) => badge(s, { active: "green", approved: "green", Paid: "green", pending: "amber", Pending: "amber", suspended: "red", rejected: "red", draft: "grey" }[s] || "");
  const empty = (msg) => `<div class="empty">${esc(msg)}</div>`;
  
const table = (cols, rows, emptyMsg) => {
  if (!rows || !rows.length) {
    return empty(emptyMsg || "Nothing to show yet.");
  }

  // Support both object columns and older string columns.
  const normalizedCols = cols.map((col, index) => {
    if (typeof col === "string") {
      return {
        h: col,
        cls: "",
        f: row => Array.isArray(row)
          ? (row[index] ?? "")
          : (row[col] ?? "")
      };
    }

    return col;
  });

  return `
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr>
            ${normalizedCols.map(col => `
              <th class="${col.cls || ""}">
                ${esc(col.h)}
              </th>
            `).join("")}
          </tr>
        </thead>

        <tbody>
          ${rows.map(row => `
            <tr>
              ${normalizedCols.map(col => `
                <td class="${col.cls || ""}">
                  ${typeof col.f === "function" ? col.f(row) : ""}
                </td>
              `).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
};

  const userCell = (name, sub) => `<div class="cell-user"><span class="avatar sm">${esc(initials(name))}</span><div><b>${esc(name)}</b><small>${esc(sub || "")}</small></div></div>`;
  const pctBar = (p) => p === null ? '<span class="s">No classes yet</span>' : `<div class="flex gap-2.5 items-center"><div class="progress flex-1 ${p < 60 ? "bad" : p < 75 ? "warn" : ""}"><i style="width:${p}%"></i></div><b>${p}%</b></div>`;
  const bars = (items) => { const max = Math.max(1, ...items.map((i) => i.value)); return `<div class="bars">${items.map((i) => `<div class="bar-row"><span>${esc(i.label)}</span><div class="track"><div class="fill" style="width:${(i.value / max) * 100}%"></div></div><span class="v">${i.value}</span></div>`).join("")}</div>`; };
  const donut = (pct, label, color) => { const r = 48, c = 2 * Math.PI * r; const p = pct ?? 0; return `<div class="donut"><svg width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="#E6EDF3" stroke-width="12"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="${color || "#1E7B4D"}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * p) / 100} ${c}"/></svg><b>${pct === null ? "—" : p + "%"}</b></div>`; };
  const statCard = (ico, value, label, tone) => `<div class="card stat ${tone || ""}"><span class="ico">${icon(ico)}</span><div><b>${esc(value)}</b><span>${esc(label)}</span></div></div>`;
  

const noticeList = (notices, canDelete) =>
  notices.length
    ? notices.map((n) => {
        const attachments = (n.attachments || []).map((file) => {
          const rawUrl = String(file.url || "");
          const baseUrl = String(window.GCT_API_BASE_URL || "")
            .replace(/\/+$/, "");

          const fileUrl = /^https?:\/\//i.test(rawUrl)
            ? rawUrl
            : `${baseUrl}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;

          return `
            <a
              class="notice-download"
              href="${esc(fileUrl)}"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download ${esc(file.name || "attachment")}"
            >
              <span class="notice-download-name">
                ${esc(file.name || "Download attachment")}
              </span>
              <span class="notice-download-label">Download PDF ↓</span>
            </a>
          `;
        }).join("");

        return `
          <div class="notice-card">
            <h4>
              ${esc(n.title)}
              ${n.priority === "high" ? badge("Important", "red") : ""}
              ${badge(
                n.audience === "all" ? "Everyone" : n.audience,
                "grey"
              )}
            </h4>

            <p>${esc(n.body)}</p>

            ${attachments
              ? `<div class="notice-attachments">${attachments}</div>`
              : ""}

            <div class="meta">
              <span>${fmtDate(n.date || n.created_at)}</span>
              <span>by ${esc(n.by || n.author || "GCT Admin")}</span>

              ${canDelete
                ? `<button class="btn sm danger"
                     data-act="del-notice"
                     data-id="${esc(n.id)}">Delete</button>`
                : ""}
            </div>
          </div>
        `;
      }).join("")
    : empty("No notices.");


  function noticesFor(role) { return db.all().notices.filter((n) => n.audience === "all" || n.audience === role + "s").sort((a, b) => b.date.localeCompare(a.date)); }
  function timetableGrid(entries) {
    const todayIdx = (new Date().getDay() + 6) % 7;
    let h = `<div class="tt"><div></div>${DAYS.map((d) => `<div class="th">${d}</div>`).join("")}`;
    SLOTS.forEach((t, si) => {
      h += `<div class="time">${t}</div>`;
      DAYS.forEach((_, di) => {
        const e = entries.find((x) => x.day === di && x.slot === si);
        if (!e) { h += '<div class="slot free">Free</div>'; return; }
        const c = courseById(e.courseId) || {};
        h += `<div class="slot ${di === todayIdx ? "today" : ""}"><b>${esc(c.name)}</b><small>${esc(e.room)}${e.dept ? " · " + esc(e.dept) : ""}</small></div>`;
      });
    });
    return `<div class="table-wrap px-3.5 pb-3.5">${h}</div>`;
  }

  /* ------------------------------ App shell ------------------------------ */
  /**
   * mount({ role, nav:[{id,label,icon,badge?}], panels:{id:(view,ctx)=>void}, user, subtitle })
   * Panels render into `view` and register click handlers on ctx.act[name] (matched via data-act).
   */
  function mount(opts) {
    const { role, nav, panels, user, session } = opts;
    document.body.dataset.role = role;
    if (user.status === "suspended") {
      try {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem("gct-access-token");
      } catch (e) { /* ignore */ }
      $("#app").innerHTML = '<div class="mx-auto mt-[15vh] max-w-[440px] rounded-[14px] border border-line bg-white p-7 text-center"><h2 class="font-display">Account suspended</h2><p>Your access has been suspended by the administrator. Please contact the registrar&rsquo;s office.</p><a class="btn primary" href="login.html">Back to sign in</a></div>';
      return null;
    }
    const roleLabel = { admin: "ADMINISTRATOR", teacher: "TEACHER", student: "STUDENT" }[role];
    const app = $("#app");
    app.innerHTML = `
      <div class="group/shell grid min-h-screen grid-cols-1 lg:grid-cols-[264px_1fr]" id="shell">
        <aside class="bg-grid no-print fixed inset-y-0 left-0 z-40 flex w-[272px] -translate-x-full flex-col bg-brand p-3.5 text-[#cfe0ee] transition-transform group-[.nav-open]/shell:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0" id="sidebar" aria-label="Dashboard navigation">
          <a class="flex items-center gap-2.5 border-b border-white/10 px-2 pb-4 pt-1 no-underline" href="index.html" title="Back to college website">
            <img class="h-10 w-10 rounded-[10px] bg-white object-contain p-0.5" src="assets/logo/college logo.jpg" alt="GCT crest">
            <span><b class="block font-display text-sm leading-tight text-white">Government College<br>of Technology</b><small class="text-[10.5px] tracking-[.08em] text-[#8fb2cf]">SAHIWAL · TEVTA</small></span>
          </a>
          <div class="mx-2 mb-1.5 mt-4 text-[10.5px] font-semibold tracking-[.12em] text-[#8fb2cf]">${roleLabel} PORTAL</div>
          <ul class="m-0 flex-1 list-none overflow-y-auto p-0" id="nav-list">${nav.map((n) => `<li><a class="nav-link" href="#${n.id}" data-nav="${n.id}">${icon(n.icon)}<span>${esc(n.label)}</span><span class="count" data-badge="${n.id}" hidden></span></a></li>`).join("")}</ul>
          <div class="border-t border-white/10 pt-3">
            <div class="flex items-center gap-2.5 px-2 pb-3 pt-1.5"><span class="avatar">${esc(initials(user.name))}</span><div class="min-w-0"><b class="block truncate text-[13.5px] text-white">${esc(user.name)}</b><small class="text-xs text-[#8fb2cf]">${esc(opts.subtitle || "")}</small></div></div>
            <button class="w-full cursor-pointer rounded-[10px] border border-white/35 bg-transparent p-2 font-medium text-white hover:bg-white/10" id="logout">Sign out</button>
          </div>
        </aside>
        <div class="no-print fixed inset-0 z-[35] hidden bg-[#0a1e30]/45 group-[.nav-open]/shell:block lg:!hidden" id="scrim"></div>
        <div class="flex min-w-0 flex-col">
          
          <header class="no-print sticky top-0 z-30 flex items-center gap-3.5 border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:px-7">
            <button class="icon-btn lg:!hidden" id="menu" aria-label="Open menu">${icon("menu")}</button>
            <div><h1 class="text-[19px]" id="page-title"></h1><div class="hidden text-[12.5px] text-muted sm:block" id="page-crumb"></div></div>
            <div class="flex-1"></div>
            <a class="icon-btn" href="index.html" title="College website" aria-label="College website">${icon("home")}</a>
            <div class="notif-wrap relative"><button class="icon-btn" id="bell" aria-label="Notices">${icon("bell")}<span class="[&[hidden]]:hidden absolute -right-[5px] -top-[5px] grid h-[17px] min-w-[17px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white" id="bell-dot" hidden></span></button><div class="absolute right-0 top-[46px] hidden w-[340px] max-w-[calc(100vw-32px)] overflow-hidden rounded-xl border border-line bg-white shadow-[0_16px_40px_rgba(15,61,99,.18)]" id="notif-pop"></div></div>
          </header>
          <main class="w-full max-w-[1280px] px-4 pb-16 pt-[26px] lg:px-7" id="view" tabindex="-1"></main>
        </div>
      </div>`;
    const shell = $("#shell"), view = $("#view");
    const ctx = { act: {}, session, user, role, refresh: () => render(), setBadge: (id, n) => { const b = $(`[data-badge="${id}"]`); if (b) { b.hidden = !n; b.textContent = n; } } };

    $("#logout").onclick = logout;
    $("#menu").onclick = () => shell.classList.toggle("nav-open");
    $("#scrim").onclick = () => shell.classList.remove("nav-open");

    // notifications
    const myNotices = () => noticesFor(role);
    const seen = () => { try { return Number(localStorage.getItem(SEEN_KEY + role) || 0); } catch (e) { return 0; } };
    function updateBell() {
      const unread = myNotices().filter((n) => new Date(n.date).getTime() > seen()).length;
      const dot = $("#bell-dot"); dot.hidden = !unread; dot.textContent = unread;
      $("#notif-pop").innerHTML = `<header class="border-b border-line px-4 py-3 font-display font-semibold">Latest notices</header>` + (myNotices().slice(0, 5).map((n) => `<div class="border-b border-line px-4 py-[11px] text-[13px] last:border-b-0"><b>${esc(n.title)}</b><small class="block text-muted">${fmtDate(n.date)}</small></div>`).join("") || '<div class="border-b border-line px-4 py-[11px] text-[13px] last:border-b-0">No notices.</div>') + `<div class="border-b border-line px-4 py-[11px] text-[13px] last:border-b-0"><a href="#notices" data-notices>View all notices →</a></div>`;
    }
    $("#bell").onclick = (e) => { e.stopPropagation(); $("#notif-pop").classList.toggle("hidden"); try { localStorage.setItem(SEEN_KEY + role, String(Date.now())); } catch (er) { /* ignore */ } $("#bell-dot").hidden = true; };
    document.addEventListener("click", (e) => { if (!e.target.closest(".notif-wrap")) $("#notif-pop").classList.add("hidden"); else if (e.target.closest("[data-notices]")) $("#notif-pop").classList.add("hidden"); });

    view.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]"); if (!el || !view.contains(el)) return;
      const fn = ctx.act[el.dataset.act]; if (fn) fn(el, e);
    });
    view.addEventListener("input", (e) => { const el = e.target.closest("[data-input]"); if (el && ctx.act[el.dataset.input]) ctx.act[el.dataset.input](el, e); });
    view.addEventListener("change", (e) => { const el = e.target.closest("[data-change]"); if (el && ctx.act[el.dataset.change]) ctx.act[el.dataset.change](el, e); });

    function render() {
      const id = (location.hash || "").slice(1).split("?")[0];
      const cur = nav.find((n) => n.id === id) || nav[0];
      ctx.act = {};
      $$("#nav-list a").forEach((a) => a.classList.toggle("active", a.dataset.nav === cur.id));
      $("#page-title").textContent = cur.label;
      $("#page-crumb").textContent = `${roleLabel[0] + roleLabel.slice(1).toLowerCase()} · ${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`;
      document.title = `${cur.label} · ${roleLabel[0] + roleLabel.slice(1).toLowerCase()} Dashboard · GCT Sahiwal`;
      shell.classList.remove("nav-open");
      try { panels[cur.id](view, ctx); } catch (err) { console.error(err); view.innerHTML = `<div class="banner">Something went wrong while loading this page: ${esc(err.message)}</div>`; }
      updateBell();
      if (opts.onRender) opts.onRender(ctx);
    }
    window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
    render();
    return ctx;
  }

  window.GCT = { $, $$, esc, uid, today, fmtDate, initials, icon, db, DEPTS, SLOTS, DAYS, gradeOf, pointsOf, deptName, courseById, teacherById, studentById, coursesForDept, rosterFor, attendanceOf, matchDept, getSession, logout, requireRole, resolveUser, toast, modal, confirmBox, badge, statusBadge, empty, table, userCell, pctBar, bars, donut, statCard, noticeList, noticesFor, timetableGrid, mount };
})();
