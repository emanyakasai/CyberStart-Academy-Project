/* =====================================================================
   CyberStart Academy — Main JavaScript (js/main.js)
   ---------------------------------------------------------------------
   This file makes the homepage interactive:
   1. Opens and closes the mobile navigation menu.
   2. Adds a stronger shadow to the navbar when you scroll.
   3. Highlights the navigation link for the section you're viewing.
   4. Tracks completed beginner courses using browser localStorage.
   5. Gently fades cards into view as you scroll down.
   6. Keeps the footer copyright year up to date.
   ===================================================================== */

// Key name used to save course progress inside the browser's localStorage
const STORAGE_KEY = "cyberstart_completed_courses";

// Wait until the HTML page is fully loaded before running our code
document.addEventListener("DOMContentLoaded", () => {
  setupMobileMenu();
  setupNavbarScroll();
  setupActiveNavHighlight();
  setupCourseProgress();
  setupScrollReveal();
  updateFooterYear();
});

/* ---------------------------------------------------------------------
   1. MOBILE NAVIGATION MENU
   --------------------------------------------------------------------- */
function setupMobileMenu() {
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  if (!menuToggle || !navLinks) return;

  // Toggle the dropdown menu when clicking the hamburger button
  menuToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuToggle.classList.toggle("open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // Automatically close the mobile menu after clicking any link
  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuToggle.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });
}

/* ---------------------------------------------------------------------
   2. NAVBAR SHADOW ON SCROLL
   --------------------------------------------------------------------- */
function setupNavbarScroll() {
  const navbar = document.getElementById("navbar");
  if (!navbar) return;

  const onScroll = () => {
    navbar.classList.toggle("scrolled", window.scrollY > 20);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------------------------------------------------------------------
   3. ACTIVE NAVIGATION LINK HIGHLIGHT
   --------------------------------------------------------------------- */
function setupActiveNavHighlight() {
  const sections = document.querySelectorAll("main section[id]");
  const navItems = document.querySelectorAll(".nav-link");

  if (!sections.length || !navItems.length) return;

  const onScroll = () => {
    const scrollPosition = window.scrollY + 120;
    let currentId = "home";

    sections.forEach((section) => {
      if (scrollPosition >= section.offsetTop) {
        currentId = section.id;
      }
    });

    navItems.forEach((link) => {
      const targetId = link.getAttribute("href").replace("#", "");
      link.classList.toggle("active", targetId === currentId);
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------------------------------------------------------------------
   4. COURSE PROGRESS TRACKING (Saved in localStorage)
   --------------------------------------------------------------------- */
function loadCompletedCourses() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (error) {
    // If browser storage is blocked, return an empty list safely
    return [];
  }
}

function saveCompletedCourses(courses) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(courses));
  } catch (error) {
    // Ignore storage errors so the page continues working smoothly
  }
}

function setupCourseProgress() {
  const courseCards = document.querySelectorAll(".course-card[data-course-id]");
  const buttons = document.querySelectorAll(".course-btn[data-toggle-course]");
  const percentLabel = document.getElementById("previewPercent");
  const progressBar = document.getElementById("previewProgressBar");
  const progressFill = document.getElementById("previewProgressFill");

  if (!courseCards.length) return;

  let completed = loadCompletedCourses();

  function renderProgress() {
    courseCards.forEach((card) => {
      const id = card.dataset.courseId;
      const isDone = completed.includes(id);
      const btn = card.querySelector(".course-btn");

      card.classList.toggle("completed", isDone);
      if (btn) {
        btn.textContent = isDone ? "Completed ✓" : "Mark Complete";
        btn.setAttribute("aria-pressed", String(isDone));
      }
    });

    // Update the "Beginner Readiness" progress bar in the hero card
    const percent = Math.round((completed.length / courseCards.length) * 100);
    if (percentLabel) percentLabel.textContent = `${percent}% Complete`;
    if (progressFill) progressFill.style.width = `${percent}%`;
    if (progressBar) progressBar.setAttribute("aria-valuenow", String(percent));
  }

  // Listen for clicks on every "Mark Complete" button
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const courseId = button.dataset.toggleCourse;
      if (completed.includes(courseId)) {
        completed = completed.filter((id) => id !== courseId);
      } else {
        completed.push(courseId);
      }
      saveCompletedCourses(completed);
      renderProgress();
    });
  });

  // Draw the saved progress right when the page opens
  renderProgress();
}

/* ---------------------------------------------------------------------
   5. SMOOTH FADE-IN ON SCROLL
   --------------------------------------------------------------------- */
function setupScrollReveal() {
  const elements = document.querySelectorAll(".reveal");
  if (!elements.length) return;

  // Fallback for older browsers that don't support IntersectionObserver
  if (!("IntersectionObserver" in window)) {
    elements.forEach((el) => el.classList.add("visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          obs.unobserve(entry.target); // Animate each item only once
        }
      });
    },
    { threshold: 0.12 }
  );

  elements.forEach((el) => observer.observe(el));
}

/* ---------------------------------------------------------------------
   6. AUTOMATIC FOOTER YEAR
   --------------------------------------------------------------------- */
function updateFooterYear() {
  const yearSpan = document.getElementById("currentYear");
  if (yearSpan) {
    yearSpan.textContent = String(new Date().getFullYear());
  }
}
