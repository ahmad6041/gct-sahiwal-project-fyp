/* GCT Sahiwal — Admin dashboard */
(function () {
  "use strict";

  const G = window.GCT;
  const {
    esc, db, icon, badge, statusBadge, table, userCell,
    pctBar, bars, donut, statCard, modal, confirmBox,
    toast, fmtDate, uid, deptName, courseById,
    teacherById, attendanceOf, gradeOf
  } = G;

  const session = G.requireRole("admin");
  if (!session) return;

  const me = G.resolveUser(session);
  const deptOptions = () =>
    db.all().departments.map(d => [d.id, d.name]);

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
    { id: "settings", label: "Settings", icon: "cog" }
  ];

  const head = (title, sub, actions) =>
    `<div class="page-head">
      <div>
        <h2>${esc(title)}</h2>
        ${sub ? `<p>${esc(sub)}</p>` : ""}
      </div>
      <div class="actions">${actions || ""}</div>
    </div>`;

  const addBtn = (act, label) =>
    `<button class="btn primary" data-act="${act}">
      ${icon("plus")}${esc(label)}
    </button>`;

  const pendingResults = () =>
    db.all().marks.filter(m => m.status === "pending");

  const pendingApps = () =>
    db.all().applications.filter(a => a.status === "pending");

  /* ------------------------------ Overview ------------------------------ */

  function overview(view, ctx) {
    const d = db.all();
    const active = d.students.filter(s => s.status === "active");

    let total = 0;
    let present = 0;

    d.attendance.forEach(record => {
      Object.values(record.marks).forEach(mark => {
        total++;
        if (mark !== "A") present++;
      });
    });

    const attPct = total
      ? Math.round((present / total) * 100)
      : null;

    const pr = pendingResults();
    const pa = pendingApps();
    const prGroups = new Set(pr.map(m => m.courseId)).size;

    const hour = new Date().getHours();
    const hello = hour < 12
      ? "Good morning"
      : hour < 17
        ? "Good afternoon"
        : "Good evening";

    view.innerHTML = `
      <div class="hero">
        <div>
          <h2>${hello}, ${esc(me.name.split(" ")[0])}</h2>
          <p>Here is what is happening at Government College of Technology today.</p>
        </div>
        <span class="chip">
          ${d.settings.admissionsOpen ? "Admissions open" : "Admissions closed"}
        </span>
      </div>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
        <div id="mysql-active-students">
          ${statCard("cap", "Loading...", "Active students")}
        </div>
        ${statCard(
          "users",
          d.teachers.filter(x => x.status === "active").length,
          "Teachers",
          "green"
        )}
        ${statCard("building", d.departments.length, "Departments")}
        ${statCard(
          "clip",
          pr.length ? prGroups : 0,
          "Result sets awaiting approval",
          pr.length ? "amber" : "green"
        )}
      </div>

      <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div class="grid gap-4">
          <div class="card">
            <div class="card-h">
              <h3>Students per department</h3>
              <a href="#departments">Manage</a>
            </div>
            <div class="card-b">
              ${bars(d.departments.map(x => ({
                label: x.name.replace(" Technology", ""),
                value: active.filter(s => s.dept === x.id).length
              })))}
            </div>
          </div>

          <div class="card">
            <div class="card-h">
              <h3>Recent activity</h3>
              <a href="#settings">Full log</a>
            </div>
            <div class="card-b flush">
              <ul class="list">
                ${d.activity.slice(0, 6).map(l => `
                  <li>
                    <div>
                      <div class="t">${esc(l.text)}</div>
                      <div class="s">${esc(l.who)}</div>
                    </div>
                    <span class="s">${timeAgo(l.ts)}</span>
                  </li>
                `).join("")}
              </ul>
            </div>
          </div>
        </div>

        <div class="grid gap-4 content-start">
          <div class="card">
            <div class="card-h">
              <h3>College attendance</h3>
            </div>
            <div class="card-b">
              <div class="donut-wrap">
                ${donut(attPct)}
                <div class="legend">
                  <span>Average across all classes this term</span>
                  <span><a href="#attendance">View by course →</a></span>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-h">
              <h3>Needs your attention</h3>
            </div>
            <div class="card-b flush">
              <ul class="list">
                <li>
                  <div>
                    <div class="t">Marks awaiting approval</div>
                    <div class="s">
                      ${pr.length} entries · ${prGroups} course${prGroups === 1 ? "" : "s"}
                    </div>
                  </div>
                  <a href="#results">Review</a>
                </li>
                <li>
                  <div>
                    <div class="t">New admission applications</div>
                    <div class="s">${pa.length} pending</div>
                  </div>
                  <a href="#admissions">Open</a>
                </li>
                <li>
                  <div>
                    <div class="t">Inactive accounts</div>
                    <div class="s">
                      ${d.students.filter(s => s.status === "inactive").length +
                        d.teachers.filter(s => s.status === "inactive").length}
                      accounts
                    </div>
                  </div>
                  <a href="#settings">Settings</a>
                </li>
              </ul>
            </div>
          </div>

          <div class="card">
            <div class="card-h">
              <h3>Quick actions</h3>
            </div>
            <div class="card-b">
              <div class="quick">
                <button data-act="q-student">${icon("cap")}Add student</button>
                <button data-act="q-teacher">${icon("users")}Add teacher</button>
                <button data-act="q-notice">${icon("mail")}Publish notice</button>
                <a href="#results">${icon("clip")}Approve results</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    (async () => {
      const target = view.querySelector("#mysql-active-students");

      try {
        const result = await GCTApi.request("/api/users?role=student");

        const students = Array.isArray(result)
          ? result
          : (result.users || result.data || []);

        const activeCount = students.filter(
          student => student.status === "active"
        ).length;

        if (target) {
          target.innerHTML = statCard(
            "cap",
            activeCount,
            "Active students"
          );
        }
      } catch (error) {
        console.error("Could not load MySQL student count:", error);

        if (target) {
          target.innerHTML = statCard(
            "cap",
            "—",
            "Active students"
          );
        }
      }
    })();

    ctx.act["q-student"] = () => {
      modal({
        title: "Add student",
        fields: studentForm(),
        onSubmit: async v => {
          const ok = await saveStudent(v);
          if (ok) ctx.refresh();
          return ok;
        }
      });
    };

    ctx.act["q-teacher"] = () => {
      location.hash = "#teachers";
    };

    ctx.act["q-notice"] = () => {
      location.hash = "#notices";
    };
  }

  function timeAgo(ts) {
    const m = Math.round((Date.now() - ts) / 60000);

    return m < 60
      ? Math.max(m, 1) + "m ago"
      : m < 1440
        ? Math.round(m / 60) + "h ago"
        : Math.round(m / 1440) + "d ago";
  }

  /* ------------------------------ Students ------------------------------ */

  function studentForm(s) {
    const v = s || {};

    return [
      {
        name: "name",
        label: "Full name",
        value: v.name,
        required: true,
        span: true
      },
      {
        name: "roll",
        label: "Roll number",
        value: v.roll,
        required: true,
        placeholder: "DAE-CS-231045"
      },
      {
        name: "dept",
        label: "Department",
        type: "select",
        options: deptOptions(),
        value: v.dept || "CS"
      },
      {
        name: "semester",
        label: "Semester",
        type: "select",
        options: [1, 2, 3, 4, 5, 6],
        value: v.semester || 1
      },
      {
        name: "section",
        label: "Class / section",
        type: "select",
        options: ["A", "B", "C"],
        value: v.section || "A"
      },
      {
        name: "email",
        label: "Email",
        type: "email",
        value: v.email,
        required: !s
      },
      {
        name: "phone",
        label: "Phone",
        value: v.phone
      },
      {
        name: "guardian",
        label: "Guardian",
        value: v.guardian,
        span: true
      },
      ...(!s ? [
        {
          name: "password",
          label: "Password — account setup (optional, 12+ characters)",
          type: "password",
          minLength: 12,
          span: true,
          placeholder: "Leave blank to generate automatically"
        },
        {
          name: "confirmPassword",
          label: "Confirm password",
          type: "password",
          minLength: 12,
          span: true
        }
      ] : [])
    ];
  }

  async function saveStudent(vals, existing) {
    try {
      if (!existing && vals.password &&
          vals.password !== vals.confirmPassword) {
        toast("Passwords do not match.", "err");
        return false;
      }

      if (!existing && vals.password &&
          vals.password.length < 12) {
        toast("Password must contain at least 12 characters.", "err");
        return false;
      }

      const payload = {
        role: "student",
        ...(!existing && vals.password
          ? { password: vals.password }
          : {}),
        identifier: vals.roll.trim(),
        fullName: vals.name.trim(),
        email: vals.email.trim(),
        phone: vals.phone?.trim() || "",
        department: vals.dept,
        semester: Number(vals.semester),
        section: vals.section
      };

      if (existing) {
        await GCTApi.request(`/api/users/${existing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      } else {
        const created = await GCTApi.request("/api/users", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        if (created.temporaryPassword) {
          window.prompt(
            "Student account created. Copy this temporary password and share it securely:",
            created.temporaryPassword
          );
        }
      }

      toast(
        existing
          ? "Student updated in MySQL."
          : "Student added to MySQL. The user must change the password after first login.",
        "ok"
      );

      return true;
    } catch (error) {
      toast(error.message || "Could not save student.", "err");
      return false;
    }
  }
    /* ------------------------------ Students ------------------------------ */

  async function students(view, ctx) {
    view.innerHTML =
      head(
        "Students",
        "Manage student accounts and academic information.",
        addBtn("add", "Add student")
      ) +
      '<div class="card" id="mysql-students">Loading students...</div>';

    const target = view.querySelector("#mysql-students");

    async function loadStudents() {
      try {
        const result = await GCTApi.request("/api/users?role=student");
        const rows = Array.isArray(result)
          ? result
          : (result.users || result.data || []);

        if (!rows.length) {
          target.innerHTML =
            '<p class="text-muted">No student accounts found.</p>';
          return;
        }

        
ctx.studentsCache = rows;

target.innerHTML = `
  <div class="overflow-x-auto">
    <table class="w-full">
      <thead>
        <tr>
          <th>Student</th>
          <th>Roll number</th>
          <th>Department</th>
          <th>Semester</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>

      <tbody>
        ${rows.map(student => {
          const studentName = esc(
            student.full_name || student.fullName || "Student"
          );

          const email = esc(student.email || "—");
          const rollNumber = esc(
            student.roll_number || student.identifier || "—"
          );

          const department = esc(student.department || "—");
          const semester = esc(student.semester ?? "—");
          const id = esc(student.id);

          return `
            <tr>
              <td>
                <div class="font-semibold">${studentName}</div>
                <div class="text-muted">${email}</div>
              </td>

              <td>${rollNumber}</td>
              <td>${department}</td>
              <td>${semester}</td>

              <td>${statusBadge(student.status)}</td>

              <td>
                <button
                  class="btn sm"
                  data-act="edit-student"
                  data-id="${id}">
                  Edit
                </button>

                <button
                  class="btn sm danger"
                  data-act="delete-student"
                  data-id="${id}">
                  Delete
                </button>
              </td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  </div>
`;


        ctx.studentsCache = rows;
      } catch (error) {
        target.innerHTML =
          `<p class="text-muted">Could not load students: ${esc(error.message)}</p>`;
      }
    }

    ctx.act.add = () => {
      modal({
        title: "Add student",
        fields: studentForm(),
        submit: "Create student",
        onSubmit: async values => {
          const ok = await saveStudent(values);
          if (ok) await loadStudents();
          return ok;
        }
      });
    };

    ctx.act["edit-student"] = el => {
      const student = (ctx.studentsCache || []).find(
        s => String(s.id) === String(el.dataset.id)
      );

      if (!student) return;

      modal({
        title: "Edit student",
        fields: studentForm({
          name: student.full_name,
          roll: student.roll_number || student.identifier,
          email: student.email,
          phone: student.phone,
          dept: student.department,
          semester: student.semester,
          section: student.section
        }),
        submit: "Save changes",
        onSubmit: async values => {
          const ok = await saveStudent(values, student);
          if (ok) await loadStudents();
          return ok;
        }
      });
    };

    ctx.act["delete-student"] = el => {
      confirmBox(
        "Permanently delete this student account? This action cannot be undone.",
        async () => {
          try {
            await GCTApi.request(
              `/api/users/${el.dataset.id}?role=student`,
              { method: "DELETE" }
            );

            toast("Student account deleted.", "ok");
            await loadStudents();
          } catch (error) {
            toast(error.message || "Could not delete student.", "err");
          }
        },
        "Delete permanently"
      );
    };

    await loadStudents();
  }

  /* ------------------------------ Teachers ------------------------------ */

  function teacherForm(t) {
    const v = t || {};

    return [
      {
        name: "name",
        label: "Full name",
        value: v.name,
        required: true,
        span: true
      },
      {
        name: "identifier",
        label: "Teacher ID",
        value: v.identifier,
        required: true
      },
      {
        name: "email",
        label: "Email",
        type: "email",
        value: v.email,
        required: true
      },
      {
        name: "phone",
        label: "Phone",
        value: v.phone
      },
      {
        name: "dept",
        label: "Department",
        type: "select",
        options: deptOptions(),
        value: v.dept || "CS"
      },
      {
        name: "qualification",
        label: "Qualification",
        value: v.qualification
      },
      ...(!t ? [
        {
          name: "password",
          label: "Password (optional, 12+ characters)",
          type: "password",
          span: true,
          placeholder: "Leave blank to generate automatically"
        },
        {
          name: "confirmPassword",
          label: "Confirm password",
          type: "password",
          span: true
        }
      ] : [])
    ];
  }

  async function teachers(view, ctx) {
    view.innerHTML =
      head(
        "Teachers",
        "Manage teacher accounts and faculty information.",
        addBtn("add", "Add teacher")
      ) +
      '<div class="card" id="mysql-teachers">Loading teachers...</div>';

    const target = view.querySelector("#mysql-teachers");

    async function loadTeachers() {
      try {
        const result = await GCTApi.request("/api/users?role=teacher");
        const rows = Array.isArray(result)
          ? result
          : (result.users || result.data || []);

        if (!rows.length) {
          target.innerHTML =
            '<p class="text-muted">No teacher accounts found.</p>';
          return;
        }

        
ctx.teachersCache = rows;

target.innerHTML = `
  <div class="overflow-x-auto">
    <table class="w-full">
      <thead>
        <tr>
          <th>Teacher</th>
          <th>Teacher ID</th>
          <th>Department</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(teacher => {
          const name = esc(
            teacher.full_name || teacher.fullName || "Teacher"
          );
          const email = esc(teacher.email || "—");
          const identifier = esc(teacher.identifier || "—");
          const department = esc(teacher.department || "—");
          const id = esc(teacher.id);
          const status = String(teacher.status || "unknown");

          return `
            <tr>
              <td>
                <div class="font-semibold">${name}</div>
                <div class="text-muted">${email}</div>
              </td>
              <td>${identifier}</td>
              <td>${department}</td>
              <td>${esc(status)}</td>
              <td>
                <button
                  class="btn sm"
                  data-act="edit-teacher"
                  data-id="${id}">
                  Edit
                </button>
                <button
                  class="btn sm danger"
                  data-act="delete-teacher"
                  data-id="${id}">
                  Delete
                </button>
              </td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  </div>
`;


        ctx.teachersCache = rows;
      } catch (error) {
        target.innerHTML =
          `<p class="text-muted">Could not load teachers: ${esc(error.message)}</p>`;
      }
    }

    ctx.act.add = () => {
      modal({
        title: "Add teacher",
        fields: teacherForm(),
        submit: "Create teacher",
        onSubmit: async values => {
          try {
            if (values.password &&
                values.password !== values.confirmPassword) {
              toast("Passwords do not match.", "err");
              return false;
            }

            if (values.password && values.password.length < 12) {
              toast("Password must contain at least 12 characters.", "err");
              return false;
            }

            const payload = {
              role: "teacher",
              identifier: values.identifier.trim(),
              fullName: values.name.trim(),
              email: values.email.trim(),
              phone: values.phone?.trim() || "",
              department: values.dept,
              qualification: values.qualification?.trim() || "",
              ...(values.password ? { password: values.password } : {})
            };

            const result = await GCTApi.request("/api/users", {
              method: "POST",
              body: JSON.stringify(payload)
            });

            if (result.temporaryPassword) {
              window.prompt(
                "Copy this temporary password and deliver it securely:",
                result.temporaryPassword
              );
            }

            toast("Teacher account created.", "ok");
            await loadTeachers();
            return true;
          } catch (error) {
            toast(error.message || "Could not create teacher.", "err");
            return false;
          }
        }
      });
    };

    ctx.act["edit-teacher"] = el => {
      const teacher = (ctx.teachersCache || []).find(
        t => String(t.id) === String(el.dataset.id)
      );

      if (!teacher) return;

      modal({
        title: "Edit teacher",
        fields: teacherForm({
          name: teacher.full_name,
          identifier: teacher.identifier,
          email: teacher.email,
          phone: teacher.phone,
          dept: teacher.department,
          qualification: teacher.qualification
        }),
        submit: "Save changes",
        onSubmit: async values => {
          try {
            await GCTApi.request(`/api/users/${teacher.id}`, {
              method: "PATCH",
              body: JSON.stringify({
                role: "teacher",
                identifier: values.identifier.trim(),
                fullName: values.name.trim(),
                email: values.email.trim(),
                phone: values.phone?.trim() || "",
                department: values.dept,
                qualification: values.qualification?.trim() || ""
              })
            });

            toast("Teacher updated.", "ok");
            await loadTeachers();
            return true;
          } catch (error) {
            toast(error.message || "Could not update teacher.", "err");
            return false;
          }
        }
      });
    };

    ctx.act["delete-teacher"] = el => {
      confirmBox(
        "Permanently delete this teacher account?",
        async () => {
          try {
            await GCTApi.request(
              `/api/users/${el.dataset.id}?role=teacher`,
              { method: "DELETE" }
            );

            toast("Teacher account deleted.", "ok");
            await loadTeachers();
          } catch (error) {
            toast(error.message || "Could not delete teacher.", "err");
          }
        },
        "Delete permanently"
      );
    };

    await loadTeachers();
  }

  
/* ------------------------------ Departments ------------------------------ */



async function departments(view, ctx) {
  view.innerHTML =
    head(
      "Departments",
      "Manage academic departments.",
      addBtn("add", "Add department")
    ) +
    `<div id="departments-list" class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <div class="card card-b">Loading departments...</div>
    </div>`;

  const target = view.querySelector("#departments-list");
  let departmentCache = [];

  async function loadDepartments() {
    try {
      const result = await GCTApi.request(
        "/api/academic/departments"
      );

      departmentCache = result.departments || [];

      if (!departmentCache.length) {
        target.innerHTML =
          `<div class="card card-b">No departments found.</div>`;
        return;
      }

      target.innerHTML = departmentCache.map(dep => `
        <div class="card">
          <div class="card-b">
            <h3>${esc(dep.name)}</h3>
            <p class="text-muted">${esc(dep.code)}</p>
            <p>${Number(dep.student_count || 0)} students</p>
            <p>${Number(dep.course_count || 0)} courses</p>

            <div class="flex gap-2 mt-3">
              <button
                class="btn sm"
                data-act="edit"
                data-id="${Number(dep.id)}">
                Edit
              </button>

              <button
                class="btn sm danger"
                data-act="delete-department"
                data-id="${Number(dep.id)}">
                Delete
              </button>
            </div>
          </div>
        </div>
      `).join("");

    } catch (error) {
      console.error("Department loading error:", error);

      target.innerHTML = `
        <div class="card card-b">
          Could not load departments: ${esc(error.message)}
        </div>`;
    }
  }

  await loadDepartments();

  // ADD DEPARTMENT
  ctx.act.add = () => {
    modal({
      title: "Add department",
      fields: [
        {
          name: "code",
          label: "Department code",
          required: true
        },
        {
          name: "name",
          label: "Department name",
          required: true,
          span: true
        }
      ],

      onSubmit: async values => {
        try {
          const code = values.code.trim().toUpperCase();
          const name = values.name.trim();

          await GCTApi.request("/api/academic/departments", {
            method: "POST",
            body: JSON.stringify({ code, name })
          });

          toast("Department added successfully.", "ok");
          await loadDepartments();
          return true;

        } catch (error) {
          toast(error.message || "Could not add department.", "err");
          return false;
        }
      }
    });
  };

  // EDIT DEPARTMENT
  ctx.act.edit = el => {
    const departmentId = Number(el.dataset.id);

    if (!Number.isInteger(departmentId) || departmentId <= 0) {
      toast("Invalid department ID.", "err");
      return;
    }

    const dep = departmentCache.find(
      item => Number(item.id) === departmentId
    );

    if (!dep) {
      toast("Department not found.", "err");
      return;
    }

    modal({
      title: "Edit department",
      fields: [
        {
          name: "name",
          label: "Department name",
          value: dep.name,
          required: true,
          span: true
        }
      ],

      onSubmit: async values => {
        try {
          await GCTApi.request(
            `/api/academic/departments/${departmentId}`,
            {
              method: "PUT",
              body: JSON.stringify({
                name: values.name.trim()
              })
            }
          );

          toast("Department updated successfully.", "ok");
          await loadDepartments();
          return true;

        } catch (error) {
          toast(error.message || "Could not update department.", "err");
          return false;
        }
      }
    });
  };

  // PERMANENT DELETE DEPARTMENT
  
ctx.act["delete-department"] = el => {
  const button = el.closest('[data-act="delete-department"]') || el;
  const rawId = button.dataset.id;
  const departmentId = Number(rawId);

  console.log("Delete department clicked:", {
    element: el,
    rawId,
    departmentId
  });

  if (!rawId || !Number.isInteger(departmentId) || departmentId <= 0) {
    toast("Invalid department ID. Check the Delete button data-id.", "err");
    return;
  }

  confirmBox(
    "Are you sure you want to permanently delete this department?",
    async () => {
      try {
        const result = await GCTApi.request(
          `/api/academic/departments/${departmentId}`,
          { method: "DELETE" }
        );

        toast(result.message || "Department deleted successfully.", "ok");
        await loadDepartments();

      } catch (error) {
        console.error("Department deletion error:", error);
        toast(error.message || "Could not delete department.", "err");
      }
    },
    "Delete permanently"
  );
};

}

  
/* ------------------------------ Courses ------------------------------ */

function courseForm(course) {
  const v = course || {};

  return [
    {
      name: "code",
      label: "Course code",
      value: v.code,
      required: true
    },
    {
      name: "name",
      label: "Course name",
      value: v.name,
      required: true,
      span: true
    },
    {
      name: "dept",
      label: "Department",
      type: "select",
      options: deptOptions(),
      value: v.dept || "CS"
    },
    {
      name: "semester",
      label: "Semester",
      type: "select",
      options: [1, 2, 3, 4, 5, 6],
      value: v.semester || 1
    },
    {
      name: "teacher",
      label: "Teacher",
      type: "select",
      options: db.all().teachers.map(t => [
        String(t.id),
        t.name || t.full_name || t.fullName ||
        t.identifier || "Teacher"
      ]),
      value: String(v.teacherId || v.teacher || "")
    }
  ];
}

function courses(view, ctx) {
  const rows = db.all().courses;

  view.innerHTML =
    head(
      "Courses & Exams",
      "Manage courses and teacher assignments.",
      addBtn("add", "Add course")
    ) +
    `<div class="card">
      ${table(
        ["Course", "Code", "Department", "Semester", "Teacher", "Actions"],
        rows.map(course => {
          const teacherId = course.teacherId || course.teacher;

          const teacher = db.all().teachers.find(
            t => String(t.id) === String(teacherId)
          );

          return [
            esc(course.name),
            esc(course.code),
            esc(deptName(course.dept)),
            esc(course.semester),
            esc(
              teacher?.name ||
              teacher?.full_name ||
              teacher?.fullName ||
              "Unassigned"
            ),
            `<button class="btn sm"
              data-act="edit"
              data-id="${esc(course.id)}">Edit</button>

             <button class="btn sm danger"
              data-act="delete"
              data-id="${esc(course.id)}">Delete</button>`
          ];
        })
      )}
    </div>`;

  // ADD COURSE
  ctx.act.add = () => {
    modal({
      title: "Add course",
      fields: courseForm(),

      onSubmit: values => {
        const data = db.all();

        const duplicate = data.courses.some(
          course =>
            course.code.toLowerCase() ===
            values.code.trim().toLowerCase()
        );

        if (duplicate) {
          toast("This course code already exists.", "err");
          return false;
        }

        const selectedTeacherId = values.teacher || null;

        data.courses.push({
          id: uid("C"),
          code: values.code.trim(),
          name: values.name.trim(),
          dept: values.dept,
          semester: Number(values.semester),

          // New teacher account ID field
          teacherId: selectedTeacherId,

          // Legacy field for compatibility
          teacher: selectedTeacherId
        });

        db.save();

        toast("Course added successfully.", "ok");
        ctx.refresh();

        return true;
      }
    });
  };

  // EDIT COURSE
  ctx.act.edit = el => {
    const course = db.all().courses.find(
      item => String(item.id) === String(el.dataset.id)
    );

    if (!course) {
      toast("Course not found.", "err");
      return;
    }

    modal({
      title: "Edit course",
      fields: courseForm(course),

      onSubmit: values => {
        const data = db.all();

        const duplicate = data.courses.some(
          item =>
            String(item.id) !== String(course.id) &&
            item.code.toLowerCase() ===
            values.code.trim().toLowerCase()
        );

        if (duplicate) {
          toast("This course code already exists.", "err");
          return false;
        }

        const selectedTeacherId = values.teacher || null;

        Object.assign(course, {
          code: values.code.trim(),
          name: values.name.trim(),
          dept: values.dept,
          semester: Number(values.semester),

          // Update teacher assignment
          teacherId: selectedTeacherId,

          // Keep old field synchronized
          teacher: selectedTeacherId
        });

        db.save();

        toast("Course updated successfully.", "ok");
        ctx.refresh();

        return true;
      }
    });
  };

  // DELETE COURSE
  ctx.act.delete = el => {
    confirmBox(
      "Delete this course?",
      () => {
        const data = db.all();

        const index = data.courses.findIndex(
          course =>
            String(course.id) === String(el.dataset.id)
        );

        if (index === -1) {
          toast("Course not found.", "err");
          return;
        }

        data.courses.splice(index, 1);

        db.save();

        toast("Course deleted successfully.", "ok");
        ctx.refresh();
      },
      "Delete"
    );
  };
}



  /* ------------------------------ Attendance ------------------------------ */

  


/* ------------------------------ Attendance ------------------------------ */

async function attendance(view, ctx) {
  view.innerHTML =
    head(
      "Attendance",
      "View attendance records and class summaries.",
      addBtn("add", "Create attendance")
    ) +
    '<div class="card" id="mysql-attendance">Loading attendance...</div>';

  const target = view.querySelector("#mysql-attendance");

  let attendanceCache = [];

  async function loadAttendance() {
    try {
      const result = await GCTApi.request("/api/academic/attendance");
      attendanceCache = result.attendance || [];

      if (!attendanceCache.length) {
        target.innerHTML =
          '<p class="text-muted">No attendance records found.</p>';
        return;
      }

      target.innerHTML = table(
        [
          "Course",
          "Date",
          "Present",
          "Absent",
          "Late",
          "Total",
          "Attendance",
          "Actions"
        ],
        attendanceCache.map(record => {
          const percentage = record.total
            ? Math.round(record.present / record.total * 100)
            : 0;

          return [
            esc(record.courseName),
            esc(fmtDate(record.date)),
            record.present,
            record.absent,
            record.late,
            record.total,
            pctBar(percentage),
            `<button class="btn sm danger"
              data-act="delete-attendance"
              data-id="${Number(record.id)}">
              Delete
            </button>`
          ];
        })
      );
    } catch (error) {
      console.error("Attendance loading error:", error);
      target.innerHTML =
        `<p class="text-muted">Could not load attendance: ${esc(error.message)}</p>`;
    }
  }

  // CREATE ATTENDANCE
  ctx.act.add = async () => {
    try {
      const [courseResult, studentResult] = await Promise.all([
        GCTApi.request("/api/academic/courses"),
        GCTApi.request("/api/academic/students")
      ]);

      const courses = courseResult.courses || [];
      const students = studentResult.students || [];

      if (!courses.length) {
        toast("No courses found. Add a course first.", "err");
        return;
      }

      if (!students.length) {
        toast("No student accounts found.", "err");
        return;
      }

      modal({
        title: "Create attendance record",
        submit: "Continue",
        fields: [
          {
            name: "courseId",
            label: "Course",
            type: "select",
            options: courses.map(course => [
              String(course.id),
              `${course.course_name} (${course.course_code})`
            ]),
            required: true
          },
          {
            name: "date",
            label: "Class date",
            type: "date",
            required: true
          }
        ],

        onSubmit: async values => {
          const course = courses.find(
            item => String(item.id) === String(values.courseId)
          );

          if (!course) {
            toast("Please select a valid course.", "err");
            return false;
          }

          const classStudents = students.filter(student =>
            String(student.department).toLowerCase() ===
              String(course.department).toLowerCase() &&
            Number(student.semester) === Number(course.semester)
          );

          if (!classStudents.length) {
            toast(
              "No students found for this course's department and semester.",
              "err"
            );
            return false;
          }

          // Open the student attendance marking form.
          modal({
            title: `Mark attendance — ${course.course_name}`,
            submit: "Save attendance",

            fields: classStudents.map(student => ({
              name: `student_${student.id}`,
              label: `${student.full_name} (${student.roll_number})`,
              type: "select",
              options: [
                ["present", "Present"],
                ["absent", "Absent"],
                ["late", "Late"]
              ],
              value: "present",
              required: true,
              span: true
            })),

            onSubmit: async marks => {
              try {
                const payload = {
                  courseId: Number(course.id),
                  classDate: values.date,
                  marks: classStudents.map(student => ({
                    studentId: Number(student.id),
                    status: marks[`student_${student.id}`]
                  }))
                };

                await GCTApi.request("/api/academic/attendance", {
                  method: "POST",
                  body: JSON.stringify(payload)
                });

                toast("Attendance saved successfully in MySQL.", "ok");
                await loadAttendance();
                return true;

              } catch (error) {
                toast(error.message || "Could not save attendance.", "err");
                return false;
              }
            }
          });

          return true;
        }
      });

    } catch (error) {
      console.error("Could not prepare attendance:", error);
      toast(error.message || "Could not load courses and students.", "err");
    }
  };

  // DELETE SINGLE ATTENDANCE
  ctx.act["delete-attendance"] = el => {
    const sessionId = Number(el.dataset.id);

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      toast("Invalid attendance record.", "err");
      return;
    }

    confirmBox(
      "Are you sure you want to delete this attendance record?",
      async () => {
        try {
          await GCTApi.request(
            `/api/academic/attendance/${sessionId}`,
            { method: "DELETE" }
          );

          toast("Attendance record deleted.", "ok");
          await loadAttendance();

        } catch (error) {
          toast(error.message || "Could not delete attendance.", "err");
        }
      },
      "Delete permanently"
    );
  };

  await loadAttendance();
}




  /* ------------------------------ Results ------------------------------ */

  function results(view, ctx) {
    view.innerHTML =
      head(
        "Results",
        "Review and manage student examination results."
      ) +
      '<div class="card" id="mysql-results">Loading results...</div>';

    const target = view.querySelector("#mysql-results");

    async function loadResults() {
      try {
        const result = await GCTApi.request("/api/academic/results");

        const rows = result.results || [];

        if (!rows.length) {
          target.innerHTML =
            '<p class="text-muted">No result records found.</p>';
          return;
        }

        target.innerHTML = table(
          [
            "Student",
            "Roll number",
            "Course",
            "Mid marks",
            "Final marks",
            "Grade",
            "Status"
          ],
          rows.map(r => [
            esc(r.student_name || "Student"),
            esc(r.roll_number || "—"),
            esc(r.course_name || "—"),
            esc(r.mid_marks ?? "—"),
            esc(r.final_marks ?? "—"),
            esc(r.grade || "—"),
            r.published
              ? badge("Published", "green")
              : badge("Draft", "amber")
          ])
        );

      } catch (error) {
        target.innerHTML =
          `<p class="text-muted">Could not load results: ${esc(error.message)}</p>`;
      }
    }

    loadResults();
  }

  /* ------------------------------ Notices ------------------------------ */

  async function notices(view, ctx) {
    view.innerHTML =
      head(
        "Notices",
        "Announcements shown on the public website and relevant dashboards.",
        addBtn("add", "Publish notice")
      ) +
      '<div class="card" id="mysql-notices">Loading notices...</div>';

    const target = view.querySelector("#mysql-notices");

    async function loadNotices() {
      try {
        const result = await GCTApi.request("/api/notices");
        const rows = result.notices || [];

        if (!rows.length) {
          target.innerHTML =
            '<p class="text-muted">No notices published yet.</p>';
          return;
        }

        target.innerHTML = rows.map(n => {
          const audience = {
            all: "Everyone",
            student: "Students",
            teacher: "Teachers"
          }[n.audience] || n.audience;

          const date = new Date(n.created_at).toLocaleDateString(
            "en-GB",
            {
              day: "2-digit",
              month: "short",
              year: "numeric"
            }
          );

          const attachments = (n.attachments || []).map(file => `
            <div class="notice-attachment">
              <i class="fa-solid fa-paperclip"></i>
              <a
                href="${esc(file.url || `/api/notices/public/${file.id}/download`)}"
                target="_blank"
                rel="noopener noreferrer">
                ${esc(file.original_name || file.name || "Download attachment")}
              </a>
            </div>
          `).join("");

          return `
            <div class="notice">
              <div class="notice-title">
                ${esc(n.title)}
                ${n.priority === "high" ? badge("Important", "red") : ""}
                ${badge(audience, "grey")}
              </div>

              <div class="notice-body">${esc(n.body)}</div>

              ${attachments
                ? `<div class="notice-attachments">${attachments}</div>`
                : ""
              }

              <div class="notice-date">
                ${esc(date)} · by ${esc(n.author || "Administrator")}

                <button class="btn sm danger"
                  data-act="del-notice"
                  data-id="${esc(n.id)}">
                  Delete
                </button>
              </div>
            </div>
          `;
        }).join("");

      } catch (error) {
        target.innerHTML =
          `<p class="text-muted">Could not load notices: ${esc(error.message)}</p>`;
      }
    }

    // Publish notice with optional document attachments.
    ctx.act.add = () => modal({
      title: "Publish notice",

      fields: [
        {
          name: "title",
          label: "Notice title",
          required: true,
          span: true
        },
        {
          name: "body",
          label: "Message",
          type: "textarea",
          required: true,
          span: true
        },
        {
          name: "attachments",
          label: "Upload documents (optional)",
          type: "file",
          accept: ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp",
          multiple: true,
          span: true
        },
        {
          name: "audience",
          label: "Audience",
          type: "select",
          options: [
            ["all", "Everyone"],
            ["student", "Students"],
            ["teacher", "Teachers"]
          ],
          value: "all"
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: [
            ["normal", "Normal"],
            ["high", "Important"]
          ],
          value: "normal"
        }
      ],

      submit: "Publish",

      onSubmit: async values => {
        try {
          const formData = new FormData();

          formData.append("title", values.title.trim());
          formData.append("body", values.body.trim());
          formData.append("audience", values.audience);
          formData.append("priority", values.priority);

          const files = values.attachments;

          if (files && files.length) {
            if (files.length > 5) {
              toast("You can upload a maximum of 5 files.", "err");
              return false;
            }

            for (const file of files) {
              if (file.size > 5 * 1024 * 1024) {
                toast(
                  `${file.name} is larger than 5 MB.`,
                  "err"
                );
                return false;
              }

              formData.append("attachments", file);
            }
          }

          await GCTApi.publishNotice(formData);

          toast("Notice published successfully.", "ok");

          await loadNotices();

          return true;

        } catch (error) {
          toast(
            error.message || "Could not publish notice.",
            "err"
          );

          return false;
        }
      }
    });

    // Delete notice.
    ctx.act["del-notice"] = el => confirmBox(
      "Permanently delete this notice and its attachments?",

      async () => {
        try {
          await GCTApi.request(
            `/api/notices/${el.dataset.id}`,
            {
              method: "DELETE"
            }
          );

          toast("Notice deleted from MySQL.", "ok");

          await loadNotices();

        } catch (error) {
          toast(
            error.message || "Could not delete notice.",
            "err"
          );
        }
      },

      "Delete"
    );

    await loadNotices();
  }
    /* ------------------------------ Admissions ------------------------------ */

  async function admissions(view, ctx) {
    view.innerHTML =
      head(
        "Admissions",
        "Review applications submitted from the public admission form.",
        `<button class="btn primary" data-act="generate-admission-pdf">
          <i class="fa-solid fa-file-pdf"></i>
          Generate Admission PDF
        </button>`
      ) +
      '<div class="card" id="mysql-admissions">Loading applications...</div>';

    const target = view.querySelector("#mysql-admissions");

    async function loadApplications() {
      try {
        const result = await GCTApi.request("/api/admissions");
        const rows = result.applications || [];

        const pending = rows.filter(
          a => a.status === "pending"
        ).length;

        ctx.setBadge("admissions", pending);

        if (!rows.length) {
          target.innerHTML =
            '<p class="text-muted">No admission applications have been submitted yet.</p>';
          return;
        }

        target.innerHTML = rows.map(a => {
          const p = a.payload || {};

          const quota =
            p.specialQuota && p.specialQuota !== "none"
              ? p.specialQuota === "hafiz"
                ? "Hafiz-e-Quran"
                : "Child of GCT teacher"
              : "No special quota";

          const date = a.submitted_at
            ? new Date(a.submitted_at).toLocaleDateString("en-GB")
            : "—";

          return `
            <article class="notice">
              <div class="notice-title">
                ${esc(a.applicant_name)}
                ${badge(
                  a.status,
                  a.status === "pending"
                    ? "amber"
                    : a.status === "approved"
                      ? "green"
                      : "red"
                )}
              </div>

              <div class="notice-body">
                <b>Reference:</b> ${esc(a.reference)}
                · <b>Program:</b> ${esc(a.first_preference)}
                <br>
                <b>Email:</b> ${esc(a.email)}
                <br>
                <b>Special quota:</b> ${esc(quota)}
                ${
                  a.roll_number
                    ? `<br><b>Roll Number:</b> ${esc(a.roll_number)}`
                    : ""
                }
              </div>

              <div class="notice-date">
                Submitted ${esc(date)}

                ${
                  a.status === "pending"
                    ? `
                      <button class="btn sm green"
                        data-act="approve-admission"
                        data-id="${esc(a.id)}">
                        Approve
                      </button>

                      <button class="btn sm danger"
                        data-act="reject-admission"
                        data-id="${esc(a.id)}">
                        Reject
                      </button>
                    `
                    : ""
                }

                <button class="btn sm danger"
                  data-act="delete-admission"
                  data-id="${esc(a.id)}">
                  Delete
                </button>
              </div>
            </article>
          `;
        }).join("");

      } catch (error) {
        target.innerHTML =
          `<p class="text-muted">Could not load applications: ${esc(error.message)}</p>`;
      }
    }

    async function decide(id, decision) {
      try {
        const result = await GCTApi.request(
          `/api/admissions/${encodeURIComponent(id)}/decision`,
          {
            method: "POST",
            body: JSON.stringify({ decision })
          }
        );

        toast(result.message || `Application ${decision}.`, "ok");

        if (result.temporaryPassword) {
          window.prompt(
            "Copy this temporary password and share it securely:",
            result.temporaryPassword
          );
        }

        await loadApplications();

      } catch (error) {
        toast(
          error.message || "Could not update application.",
          "err"
        );
      }
    }

    ctx.act["approve-admission"] = el => confirmBox(
      "Approve this application and create the student account?",
      () => decide(el.dataset.id, "approved"),
      "Approve"
    );

    ctx.act["reject-admission"] = el => confirmBox(
      "Reject this admission application?",
      () => decide(el.dataset.id, "rejected"),
      "Reject"
    );

    ctx.act["delete-admission"] = el => confirmBox(
      "Permanently delete this admission application?",
      async () => {
        try {
          const result = await GCTApi.request(
            `/api/admissions/${encodeURIComponent(el.dataset.id)}`,
            { method: "DELETE" }
          );

          toast(result.message || "Application deleted.", "ok");
          await loadApplications();

        } catch (error) {
          toast(
            error.message || "Could not delete application.",
            "err"
          );
        }
      },
      "Delete"
    );

    // Generate an approved student list for printing or saving as PDF.
    ctx.act["generate-admission-pdf"] = async el => {
      const printWindow = window.open("", "_blank");

      if (!printWindow) {
        toast("Please allow pop-ups for localhost.", "err");
        return;
      }

      el.disabled = true;

      try {
        const result = await GCTApi.request(
          "/api/admissions?status=approved"
        );

        const rows = result.applications || [];

        if (!rows.length) {
          printWindow.close();
          toast("No approved applications available.", "err");
          return;
        }

        const tableRows = rows.map((student, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${esc(student.roll_number || "Not assigned")}</td>
            <td>${esc(student.applicant_name)}</td>
            <td>${esc(student.reference)}</td>
            <td>${esc(student.first_preference)}</td>
          </tr>
        `).join("");

        const date = new Date().toLocaleDateString("en-GB");

        printWindow.document.open();

        printWindow.document.write(`
          <!DOCTYPE html>
          <html lang="en">
          <head>
            <meta charset="UTF-8">
            <title>GCT Sahiwal Admission Selection List</title>

            <style>
              body {
                font-family: Arial, sans-serif;
                margin: 35px;
                color: #172b40;
              }

              header {
                text-align: center;
                border-bottom: 3px solid #087f5b;
                padding-bottom: 18px;
                margin-bottom: 25px;
              }

              h1 { font-size: 23px; }
              h2 { font-size: 18px; }

              .meta {
                margin: 20px 0;
                display: flex;
                justify-content: space-between;
              }

              table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12px;
              }

              th, td {
                border: 1px solid #b8c5ce;
                padding: 10px 8px;
                text-align: left;
              }

              th {
                background: #e9f5f0;
                color: #124b3a;
              }

              footer {
                margin-top: 45px;
                display: flex;
                justify-content: space-between;
              }

              .signature {
                border-top: 1px solid #333;
                padding-top: 8px;
                width: 190px;
                text-align: center;
              }

              @media print {
                body { margin: 15mm; }
              }
            </style>
          </head>

          <body>
            <header>
              <h1>GOVERNMENT COLLEGE OF TECHNOLOGY</h1>
              <h2>SAHIWAL — TEVTA</h2>
              <h2>ADMISSION SELECTION LIST</h2>
            </header>

            <div class="meta">
              <span>Publication date: ${esc(date)}</span>
              <span>Approved students: ${rows.length}</span>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Sr.</th>
                  <th>Roll Number</th>
                  <th>Student Name</th>
                  <th>Application Reference</th>
                  <th>Program</th>
                </tr>
              </thead>
              <tbody>
                ${tableRows}
              </tbody>
            </table>

            <footer>
              <div class="signature">Prepared by</div>
              <div class="signature">Principal / Authorized Officer</div>
            </footer>

            <script>
              window.onload = function () {
                window.focus();
                window.print();
              };
            <\/script>
          </body>
          </html>
        `);

        printWindow.document.close();

        toast("Admission selection list prepared.", "ok");

      } catch (error) {
        printWindow.close();

        toast(
          error.message || "Could not generate admission PDF.",
          "err"
        );

      } finally {
        el.disabled = false;
      }
    };

    await loadApplications();
  }

  /* ------------------------------ Settings ------------------------------ */

  function settings(view, ctx) {
    view.innerHTML =
      head(
        "Settings",
        "Manage your administrator account."
      ) +
      `
      <div class="card">
        <div class="card-h">
          <h3>Security & Password</h3>
        </div>

        <div class="card-b">
          <form id="adminPasswordForm" class="form-grid">
            <div class="field span-2">
              <label for="adminCurrentPassword">Current password</label>
              <input
                id="adminCurrentPassword"
                type="password"
                minlength="8"
                maxlength="128"
                required
              >
            </div>

            <div class="field">
              <label for="adminNewPassword">New password</label>
              <input
                id="adminNewPassword"
                type="password"
                minlength="12"
                maxlength="128"
                required
              >
            </div>

            <div class="field">
              <label for="adminConfirmPassword">Confirm new password</label>
              <input
                id="adminConfirmPassword"
                type="password"
                minlength="12"
                maxlength="128"
                required
              >
            </div>

            <div class="span-2">
              <button class="btn primary" type="submit">
                Change password
              </button>
            </div>
          </form>
        </div>
      </div>
      `;

    const form = view.querySelector("#adminPasswordForm");

    form.addEventListener("submit", async event => {
      event.preventDefault();

      const currentPassword =
        view.querySelector("#adminCurrentPassword").value;

      const newPassword =
        view.querySelector("#adminNewPassword").value;

      const confirmPassword =
        view.querySelector("#adminConfirmPassword").value;

      if (newPassword !== confirmPassword) {
        toast("New passwords do not match.", "err");
        return;
      }

      if (newPassword === currentPassword) {
        toast("New password must be different.", "err");
        return;
      }

      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;

      try {
        await GCTApi.changePassword({
          currentPassword,
          newPassword
        });

        sessionStorage.removeItem("gct-access-token");
        sessionStorage.removeItem("gct-session");

        toast("Password changed. Please sign in again.", "ok");

        setTimeout(() => {
          location.href = "login.html?role=admin&passwordChanged=1";
        }, 1200);

      } catch (error) {
        toast(
          error.message || "Could not change password.",
          "err"
        );

        button.disabled = false;
      }
    });
  }

  /* ------------------------------ Final Mount ------------------------------ */

  G.mount({
    role: "admin",
    session,
    user: me,
    subtitle: "Administration",
    nav,

    panels: {
      overview,
      students,
      teachers,
      departments,
      courses,
      attendance,
      results,
      notices,
      admissions,
      settings
    }
  });

})();