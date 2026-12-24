// ==========================================================================
// Government College of Technology — shared behavior
// ==========================================================================

document.addEventListener("DOMContentLoaded", () => {
  initSiteSubnav();
  initNavToggle();
  initActiveNav();
  initContactForm();
  initNotices();
  initHeroSlider();
  initLoginPage();
  initRegisterPage();
  initHeaderScroll();
  initRevealOnScroll();
});

/* ---------------- Shared subsection navigation ---------------- */
function initSiteSubnav() {
  const nav = document.querySelector('nav[aria-label="Primary"] .nav-links');
  if (!nav) return;

  const links = Array.from(nav.querySelectorAll(':scope > li > a'));
  const homeLink = links.find((link) => link.textContent.trim() === "Home");
  const aboutLink = links.find((link) => link.textContent.trim() === "About");
  const admissionsLink = links.find((link) => link.textContent.includes("Admissions"));
  const loginLink = links.find((link) => link.textContent.trim() === "Login");
  if (!homeLink || !aboutLink || !admissionsLink || !loginLink) return;

  const siteRoot = new URL(".", homeLink.href);
  const makeHref = (page, section) => {
    const url = new URL(page, siteRoot);
    if (section) url.hash = section;
    return url.href;
  };

  const addSubmenu = (link, label, items) => {
    const list = document.createElement("ul");
    list.className = "nav-submenu";
    list.setAttribute("aria-label", label);

    items.forEach((item) => {
      const itemElement = document.createElement("li");
      const itemLink = document.createElement("a");
      itemLink.href = makeHref(item.page, item.section);
      itemLink.textContent = item.label;
      itemElement.append(itemLink);
      list.append(itemElement);
    });

    const parent = link.closest("li");
    parent.classList.add("has-submenu");
    link.setAttribute("aria-haspopup", "true");
    parent.append(list);
  };

  addSubmenu(aboutLink, "About subsections", [
    { label: "Facilities", page: "about.html", section: "facilities" },
    { label: "Mission & Vision", page: "about.html", section: "mission-vision" },
    { label: "Tender", page: "about.html", section: "tender" },
  ]);

  addSubmenu(admissionsLink, "Admissions subsections", [
    { label: "Programs", page: "programs.html", section: "programs" },
    { label: "Structure", page: "programs.html", section: "structure" },
    { label: "Apply", page: "admissions.html", section: "apply" },
  ]);

  loginLink.textContent = "Portal";
  loginLink.href = makeHref("student.html");
  loginLink.classList.remove("nav-cta");
  addSubmenu(loginLink, "Portal roles", [
    { label: "Admin", page: "admin.html" },
    { label: "Teacher", page: "teacher.html" },
    { label: "Student", page: "student.html" },
  ]);

  const galleryItem = document.createElement("li");
  const galleryLink = document.createElement("a");
  galleryLink.href = makeHref("gallery.html");
  galleryLink.textContent = "Gallery";
  galleryItem.append(galleryLink);
  const contactItem = links.find((link) => link.textContent.trim() === "Contact")?.closest("li");
  nav.insertBefore(galleryItem, contactItem || null);
}

/* ---------------- Active primary navigation link ---------------- */
function initActiveNav() {
  const currentPage = new URL(window.location.href);
  const links = document.querySelectorAll('nav[aria-label="Primary"] .nav-links a');
  if (!links.length) return;

  links.forEach((link) => {
    const linkPage = new URL(link.href, currentPage.href);
    const isCurrent = linkPage.pathname === currentPage.pathname;
    link.classList.toggle("is-active", isCurrent);
  });
}

/* ---------------- Sticky navbar shadow on scroll ---------------- */
function initHeaderScroll() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const toggle = () => header.classList.toggle("scrolled", window.scrollY > 12);
  toggle();
  window.addEventListener("scroll", toggle, { passive: true });
}

/* ---------------- Fade-in sections on scroll ---------------- */
function initRevealOnScroll() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in-view"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );

  items.forEach((el) => observer.observe(el));
}

/* ---------------- Unified role-based login page ---------------- */
function initLoginPage() {
  const passwordInput = document.querySelector("#login-password");
  const toggleBtn = document.querySelector("#toggle-password");
  const form = document.querySelector("#login-form");
  const note = document.querySelector("#login-note");
  const roleTiles = document.querySelectorAll(".role-tile[data-role]");
  const roleLabelInline = document.querySelector("#role-label-inline");
  const roleLabelButton = document.querySelector("#role-label-btn");
  if (!form) return;
  let selectedRole = "admin";
  const identifierInput = form.querySelector("#login-email, #login-id");
  const setRole = (role) => {
    selectedRole = role;
    const tile = Array.from(roleTiles).find(t => t.dataset.role === role);
    roleTiles.forEach(t => t.classList.toggle("active", t === tile));
    const roleName = tile ? tile.textContent.trim() : role;
    if (roleLabelInline) roleLabelInline.textContent = roleName;
    if (roleLabelButton) roleLabelButton.textContent = roleName;
    if (identifierInput) identifierInput.placeholder = role === "student" ? "Enter your student roll number" :
      role === "teacher" ? "Enter employee ID or registered email" : "Enter admin email";
    if (note) note.textContent = "";
  };
  roleTiles.forEach(tile => tile.addEventListener("click", () => setRole(tile.dataset.role)));
  const wanted = new URLSearchParams(location.search).get("role");
  setRole(["admin","teacher","student"].includes(wanted) ? wanted : "admin");
  if (new URLSearchParams(location.search).get("denied") && note) {
    note.textContent = "Your account is not allowed to open that dashboard.";
    note.style.color = "#b3261e";
  }
  if (toggleBtn && passwordInput) toggleBtn.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    toggleBtn.textContent = show ? "Hide" : "Show";
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    if (note) note.textContent = "Signing in…";
    try {
      const identifier = identifierInput.value.trim();
      if (!window.GCTApi) throw new Error("The authentication client did not load. Refresh this page.");
      const result = await window.GCTApi.login({
        role: selectedRole,
        identifier,
        password: passwordInput.value
      });
      sessionStorage.setItem("gct-access-token", result.token);
      sessionStorage.setItem("gct-session", JSON.stringify({
        uid: result.user.id,
        role: result.user.role,
        id: result.user.identifier,
        name: result.user.name,
        email: result.user.email || "",
        dept: result.user.department || "",
        mustChangePassword: Boolean(result.user.mustChangePassword)
      }));
      if (note) {
        note.textContent = result.user.mustChangePassword
          ? "Sign-in successful. Set your new password to continue."
          : "Sign-in successful. Opening your dashboard…";
        note.style.color = "#16875D";
      }
      const tile = Array.from(roleTiles).find(t => t.dataset.role === selectedRole);
      location.assign(
  tile?.dataset.target || `${selectedRole}-dashboard.html`
);
    } catch (err) {
      if (note) { note.textContent = err.message || "Unable to continue."; note.style.color = "#b3261e"; }
    } finally { submit.disabled = false; }
  });
}

/* ---------------- Login / Register tabs ---------------- */
function initRegisterPage() {
  // Public self-registration is intentionally disabled. The college administrator creates accounts.
  const registerPanel = document.querySelector("#register-panel");
  if (registerPanel) {
    registerPanel.innerHTML = '<div class="form-note" role="status">Public registration is disabled. Please contact the GCT Sahiwal administrator to receive an account.</div>';
  }
  document.querySelectorAll('.auth-tab[data-tab="register"]').forEach((button) => {
    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
    button.title = "Accounts are created by the college administrator.";
  });
}

/* ---------------- Hero image slider ---------------- */
function initHeroSlider() {
  const slides = document.querySelectorAll(".hero-slide");
  const dots = document.querySelectorAll(".hero-dot");
  if (!slides.length) return;

  let current = 0;
  const total = slides.length;

  function goTo(index) {
    slides[current].classList.remove("active");
    if (dots[current]) {
      dots[current].classList.remove("active");
      dots[current].setAttribute("aria-selected", "false");
    }
    current = (index + total) % total;
    slides[current].classList.add("active");
    if (dots[current]) {
      dots[current].classList.add("active");
      dots[current].setAttribute("aria-selected", "true");
    }
  }

  dots.forEach((dot, i) => {
    dot.addEventListener("click", () => {
      goTo(i);
      resetTimer();
    });
  });

  let timer = setInterval(() => goTo(current + 1), 5500);
  function resetTimer() {
    clearInterval(timer);
    timer = setInterval(() => goTo(current + 1), 5500);
  }
}

/* ---------------- Mobile nav ---------------- */
function initNavToggle() {
  const toggle = document.querySelector(".nav-toggle");
  const header = document.querySelector(".site-header");
  if (!toggle || !header) return;
  toggle.addEventListener("click", () => {
    const isOpen = header.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
}

/* ---------------- Contact form ---------------- */
function initContactForm() {
  const form = document.querySelector("#contact-form");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let valid = true;

    form.querySelectorAll("[required]").forEach((field) => {
      const wrapper = field.closest(".form-field");
      const filled = field.value.trim().length > 0;
      const emailOk = field.type !== "email" || /^\S+@\S+\.\S+$/.test(field.value.trim());
      if (!filled || !emailOk) {
        valid = false;
        wrapper.classList.add("invalid");
      } else {
        wrapper.classList.remove("invalid");
      }
    });

    const status = document.querySelector("#contact-status");
    if (valid) {
      status.textContent = "Demo only: your message has not been sent. Please contact the college directly.";
      status.style.color = "#1e7b4d";
      form.reset();
    } else {
      status.textContent = "Please fix the highlighted fields.";
      status.style.color = "#b3261e";
    }
  });
}

/* ---------------- Notices (admissions page) ---------------- */
const NOTICES = [
  {
    date: "2026-09-05",
    ref: "GCT/ADM/2026-27",
    title: "Fall 2026 admissions open for all DAE programs",
    body: "Online applications for Diploma of Associate Engineering programs are open. Merit list to be displayed on the notice board and website.",
    status: "open",
  },
  {
    date: "2026-08-28",
    ref: "GCT/EXM/117",
    title: "Semester exam date sheet issued",
    body: "The date sheet for end-semester examinations has been uploaded to the examination section. Roll number slips available from the exam cell.",
    status: "open",
  },
  {
    date: "2026-08-14",
    ref: "GCT/SCH/44",
    title: "TEVTA merit scholarship applications",
    body: "Students with CGPA above 3.5 may apply for the TEVTA merit-based fee waiver through the student portal before the deadline.",
    status: "open",
  },
  {
    date: "2026-07-30",
    ref: "GCT/ADM/2026-14",
    title: "Spring 2026 admission cycle closed",
    body: "The admission cycle for Spring 2026 intake has concluded. Waiting-list candidates will be contacted directly.",
    status: "closed",
  },
];

/* ---------------- Notices (public admissions page) ---------------- */


async function initNotices() {
  const list = document.querySelector("#notice-list");
  if (!list) return;

  list.innerHTML = '<p class="text-muted">Loading notices...</p>';

  try {
    const response = await fetch("/api/notices/public");

    if (!response.ok) {
      throw new Error("Could not load notices.");
    }

    const result = await response.json();
    const notices = result.notices || [];

    if (!notices.length) {
      list.innerHTML = '<p class="text-muted">No public notices available.</p>';
      return;
    }

    list.innerHTML = notices.map((notice) => {

      // Display attached documents.
      const attachments = Array.isArray(notice.attachments)
        ? notice.attachments
        : [];

      const attachmentHTML = attachments.length
        ? `
          <div class="notice-attachments">
            <strong>
              <i class="fa-solid fa-paperclip"></i>
              Attached Documents
            </strong>

            <ul>
              ${attachments.map((file) => {
                const fileName = escapeNoticeText(file.name || "Download document");
                const fileUrl = escapeNoticeText(file.url || "");

                if (!fileUrl) return "";

                return `
                  <li>
                    <a href="${fileUrl}" download>
                      <i class="fa-solid fa-file-pdf"></i>
                      ${fileName}
                      <span>Download</span>
                    </a>
                  </li>
                `;
              }).join("")}
            </ul>
          </div>
        `
        : "";

      return `
        <div class="notice">

          <div class="notice-date">
            ${formatDate(notice.created_at)}<br>
            GCT/NOTICE/${escapeNoticeText(notice.id)}
          </div>

          <div>
            <div class="notice-title">
              ${escapeNoticeText(notice.title)}

              ${
                notice.priority === "high"
                  ? '<span class="notice-priority">Important</span>'
                  : ""
              }

              <span class="notice-audience">
                ${escapeNoticeText(
                  ({
                    all: "Everyone",
                    student: "Students",
                    teacher: "Teachers"
                  })[notice.audience] || notice.audience || "Everyone"
                )}
              </span>
            </div>

            <div class="notice-body">
              ${escapeNoticeText(notice.body)}
            </div>

            ${attachmentHTML}
          </div>

          <div class="notice-status">
            Open
          </div>

        </div>
      `;
    }).join("");

  } catch (error) {
    console.error("Notice loading error:", error);

    list.innerHTML =
      '<p class="text-muted">Unable to load notices. Please try again later.</p>';
  }
}

function escapeNoticeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
