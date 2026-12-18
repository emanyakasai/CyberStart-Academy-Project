/* =====================================================================
   CyberStart Academy — Main Shared JavaScript (js/main.js)
   ---------------------------------------------------------------------
   Runs on every page of the site to handle:
   - Mobile hamburger menu & sticky navbar shadow
   - Saving/loading completed lessons & quiz scores in localStorage
   - Updating progress bars & checkmarks on Home, Learn, Roadmap & Lessons
   - Interactive inline Knowledge Check inside each lesson page
   - Filtering lessons on learn.html and resources on resources.html
   - FAQ accordion on about.html
   - Smooth scroll-reveal animations & footer year
   ===================================================================== */

const PROGRESS_KEY = "cyberstart_completed_lessons";
const QUIZ_SCORES_KEY = "cyberstart_quiz_scores";
const LEGACY_KEY = "cyberstart_completed_courses"; // Keep compatibility with earlier v1

/* ---------------------------------------------------------------------
   STORAGE HELPERS (Safe wrappers around localStorage)
   --------------------------------------------------------------------- */
function getCompletedLessons() {
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    if (saved) return JSON.parse(saved);

    // Migrate old keys if someone used the first homepage version
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const legacyMap = {
        passwords: "password-security",
        phishing: "phishing-social-engineering",
        networks: "network-security",
        malware: "malware-ransomware",
        encryption: "cia-triad",
        ethical: "intro-cybersecurity"
      };
      const parsed = JSON.parse(legacy)
        .map((id) => legacyMap[id])
        .filter(Boolean);
      return [...new Set(parsed)];
    }
    return [];
  } catch (error) {
    return [];
  }
}

function saveCompletedLessons(list) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify([...new Set(list)]));
  } catch (error) {
    // Ignore storage errors if blocked in private mode
  }
}

function getQuizScores() {
  try {
    const saved = localStorage.getItem(QUIZ_SCORES_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch (error) {
    return {};
  }
}

function saveQuizScore(quizId, score, total) {
  const scores = getQuizScores();
  const percent = Math.round((score / total) * 100);
  const existing = scores[quizId];

  if (!existing || percent > existing.percent) {
    scores[quizId] = { score, total, percent };
    try {
      localStorage.setItem(QUIZ_SCORES_KEY, JSON.stringify(scores));
    } catch (error) {
      // Ignore storage errors
    }
  }
}

// Expose helpers cleanly so quiz.js can reuse them
window.CyberStartProgress = {
  getCompletedLessons,
  saveCompletedLessons,
  getQuizScores,
  saveQuizScore,
  toggleLesson,
  showToast
};

/* ---------------------------------------------------------------------
   INITIALIZE EVERYTHING ONCE THE PAGE LOADS
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  setupMobileMenu();
  setupNavbarScroll();
  setupLessonCompletionButtons();
  setupInlineKnowledgeCheck();
  setupLearnHubFilters();
  setupResourceFilters();
  setupFaqAccordion();
  setupResetProgress();
  syncProgressUI();
  setupScrollReveal();
  updateFooterYear();
});

// Re-sync UI when returning via browser Back/Forward cache (bfcache)
window.addEventListener("pageshow", () => {
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  if (navLinks && menuToggle) {
    navLinks.classList.remove("open");
    menuToggle.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
  syncProgressUI();
  applyActiveLearnFilter();
  if (typeof window.renderQuizTopicGrid === "function") {
    window.renderQuizTopicGrid();
  }
});

/* ---------------------------------------------------------------------
   1. TOAST NOTIFICATION
   --------------------------------------------------------------------- */
let toastTimer = null;

function showToast(message) {
  let toast = document.getElementById("siteToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "siteToast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

/* ---------------------------------------------------------------------
   2. MOBILE NAVIGATION MENU
   --------------------------------------------------------------------- */
function setupMobileMenu() {
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  if (!menuToggle || !navLinks) return;

  function closeMenu() {
    navLinks.classList.remove("open");
    menuToggle.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }

  menuToggle.addEventListener("click", (event) => {
    event.stopPropagation();
    const isOpen = navLinks.classList.toggle("open");
    menuToggle.classList.toggle("open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      const href = link.getAttribute("href") || "";
      if (href.startsWith("#")) {
        closeMenu();
      } else {
        // Delay hiding slightly so mobile/touch browsers never cancel navigation
        setTimeout(closeMenu, 150);
      }
    });
  });

  // Close menu if the user taps outside or presses Escape
  document.addEventListener("click", (event) => {
    if (!navLinks.classList.contains("open")) return;
    if (!navLinks.contains(event.target) && !menuToggle.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navLinks.classList.contains("open")) {
      closeMenu();
    }
  });
}

/* ---------------------------------------------------------------------
   3. NAVBAR SHADOW ON SCROLL
   --------------------------------------------------------------------- */
function setupNavbarScroll() {
  const navbar = document.getElementById("navbar");
  if (!navbar) return;

  const onScroll = () => {
    navbar.classList.toggle("scrolled", window.scrollY > 18);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------------------------------------------------------------------
   4. TOGGLE & SYNC LESSON PROGRESS ACROSS ALL PAGES
   --------------------------------------------------------------------- */
function toggleLesson(lessonId) {
  let completed = getCompletedLessons();
  const isNowDone = !completed.includes(lessonId);

  if (isNowDone) {
    completed.push(lessonId);
    showToast("Lesson marked complete! Progress saved.");
  } else {
    completed = completed.filter((id) => id !== lessonId);
    showToast("Lesson marked as not completed.");
  }

  saveCompletedLessons(completed);
  syncProgressUI();
  applyActiveLearnFilter();
}

function setupLessonCompletionButtons() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-toggle-lesson]");
    if (!button) return;
    toggleLesson(button.dataset.toggleLesson);
  });
}

function syncProgressUI() {
  const lessons = (window.CYBERSTART_DATA && window.CYBERSTART_DATA.lessons) || [];
  const totalLessons = lessons.length || 8;
  const completed = getCompletedLessons();
  const validDoneCount = lessons.length
    ? lessons.filter((l) => completed.includes(l.id)).length
    : completed.length;
  const percent = Math.round((validDoneCount / totalLessons) * 100);

  // Quiz score summary
  const quizScores = getQuizScores();
  const completedQuizCount = Object.keys(quizScores).length;

  // 1) Update generic progress bars & counters
  document.querySelectorAll("[data-progress-percent]").forEach((el) => {
    el.textContent = `${percent}%`;
  });
  document.querySelectorAll("[data-progress-text]").forEach((el) => {
    el.textContent = `${percent}% Complete`;
  });
  document.querySelectorAll("[data-progress-count]").forEach((el) => {
    el.textContent = `${validDoneCount} / ${totalLessons}`;
  });
  document.querySelectorAll("[data-progress-completed]").forEach((el) => {
    el.textContent = String(validDoneCount);
  });
  document.querySelectorAll("[data-progress-remaining]").forEach((el) => {
    el.textContent = String(Math.max(0, totalLessons - validDoneCount));
  });
  document.querySelectorAll("[data-quiz-count]").forEach((el) => {
    el.textContent = String(completedQuizCount);
  });
  document.querySelectorAll("[data-quiz-count-text]").forEach((el) => {
    const noun = completedQuizCount === 1 ? "quiz" : "quizzes";
    el.textContent = `${completedQuizCount} ${noun} completed so far`;
  });
  document.querySelectorAll("[data-progress-bar]").forEach((bar) => {
    bar.style.width = `${percent}%`;
  });
  document.querySelectorAll("[data-progress-track]").forEach((track) => {
    track.setAttribute("aria-valuenow", String(percent));
  });

  // 2) Update course/lesson cards
  document.querySelectorAll("[data-lesson-card]").forEach((card) => {
    const id = card.dataset.lessonCard;
    const isDone = completed.includes(id);
    card.classList.toggle("completed", isDone);

    const statusBadge = card.querySelector("[data-lesson-status]");
    if (statusBadge) {
      if (isDone) {
        statusBadge.textContent = "Completed";
        statusBadge.className = "level-badge done-badge";
      } else {
        const originalLevel = statusBadge.dataset.originalLevel || "Beginner";
        const originalClass = statusBadge.dataset.originalClass || "level-badge beginner";
        statusBadge.textContent = originalLevel;
        statusBadge.className = originalClass;
      }
    }
  });

  // 3) Update all toggle buttons (cards & inside individual lesson pages)
  document.querySelectorAll("[data-toggle-lesson]").forEach((btn) => {
    const id = btn.dataset.toggleLesson;
    const isDone = completed.includes(id);
    btn.setAttribute("aria-pressed", String(isDone));

    if (btn.classList.contains("btn")) {
      btn.textContent = isDone ? "Completed ✓ (Undo)" : "Mark Lesson Complete";
      btn.classList.toggle("btn-success", isDone);
      btn.classList.toggle("btn-primary", !isDone);
    } else {
      btn.textContent = isDone ? "Completed ✓" : "Mark Complete";
    }
  });

  // 4) Update hero preview steps & sidebar lesson links & roadmap links
  document.querySelectorAll("[data-lesson-item]").forEach((item) => {
    const id = item.dataset.lessonItem;
    const isDone = completed.includes(id);
    item.classList.toggle("done", isDone);

    const badge = item.querySelector(".step-badge, .sidebar-num");
    if (badge) {
      const original = badge.dataset.num || badge.textContent.trim();
      badge.dataset.num = original;
      badge.textContent = isDone ? "✓" : original;
      badge.classList.toggle("done", isDone);
    }

    const statusText = item.querySelector(".roadmap-status");
    if (statusText) {
      statusText.textContent = isDone ? "Completed ✓" : "Start →";
    }
  });
}

/* ---------------------------------------------------------------------
   5. INLINE KNOWLEDGE CHECK (Inside Each Lesson Page)
   --------------------------------------------------------------------- */
function setupInlineKnowledgeCheck() {
  document.querySelectorAll(".knowledge-check").forEach((box) => {
    const options = box.querySelectorAll(".kc-option");
    const feedback = box.querySelector(".kc-feedback");
    const correctIndex = Number(box.dataset.answer);
    const explanation = box.dataset.explanation || "";

    options.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        // Lock buttons after answering once, allow retry via reset button if added
        options.forEach((opt) => {
          opt.disabled = true;
          opt.classList.remove("correct", "incorrect");
        });

        const isCorrect = idx === correctIndex;
        btn.classList.add(isCorrect ? "correct" : "incorrect");

        if (!isCorrect && options[correctIndex]) {
          options[correctIndex].classList.add("correct");
        }

        if (feedback) {
          feedback.className = `kc-feedback show ${isCorrect ? "correct" : "incorrect"}`;
          feedback.textContent = isCorrect
            ? `Correct! ${explanation}`
            : `Not quite. ${explanation}`;
        }
      });
    });
  });
}

/* ---------------------------------------------------------------------
   6. LEARN HUB FILTERING (All / To Do / Completed)
   --------------------------------------------------------------------- */
let activeLearnFilter = "all";

function setupLearnHubFilters() {
  const buttons = document.querySelectorAll("[data-lesson-filter]");
  if (!buttons.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeLearnFilter = btn.dataset.lessonFilter;
      applyActiveLearnFilter();
    });
  });
}

function applyActiveLearnFilter() {
  const grid = document.getElementById("lessonsGrid");
  if (!grid) return;

  const cards = grid.querySelectorAll("[data-lesson-card]");
  const completed = getCompletedLessons();
  let visibleCount = 0;

  cards.forEach((card) => {
    const isDone = completed.includes(card.dataset.lessonCard);
    const shouldShow =
      activeLearnFilter === "all" ||
      (activeLearnFilter === "completed" && isDone) ||
      (activeLearnFilter === "todo" && !isDone);

    card.classList.toggle("hidden", !shouldShow);
    if (shouldShow) visibleCount++;
  });

  const emptyState = document.getElementById("lessonsEmptyState");
  if (emptyState) {
    emptyState.classList.toggle("hidden", visibleCount > 0);
  }
}

/* ---------------------------------------------------------------------
   7. RESOURCES PAGE CATEGORY FILTERING
   --------------------------------------------------------------------- */
function setupResourceFilters() {
  const buttons = document.querySelectorAll("[data-resource-filter]");
  const cards = document.querySelectorAll("[data-resource-category]");
  if (!buttons.length || !cards.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const category = btn.dataset.resourceFilter;

      cards.forEach((card) => {
        const match = category === "all" || card.dataset.resourceCategory === category;
        card.classList.toggle("hidden", !match);
      });
    });
  });
}

/* ---------------------------------------------------------------------
   8. FAQ ACCORDION (About Page)
   --------------------------------------------------------------------- */
function setupFaqAccordion() {
  document.querySelectorAll(".faq-question").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      if (!item) return;
      const isOpen = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(isOpen));
    });
  });
}

/* ---------------------------------------------------------------------
   9. RESET PROGRESS BUTTON (Great for testing & SIWES demos)
   --------------------------------------------------------------------- */
function setupResetProgress() {
  document.querySelectorAll("[data-reset-progress]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const confirmed = window.confirm(
        "Reset all completed lessons and saved quiz scores in this browser?"
      );
      if (!confirmed) return;

      try {
        localStorage.removeItem(PROGRESS_KEY);
        localStorage.removeItem(QUIZ_SCORES_KEY);
        localStorage.removeItem(LEGACY_KEY);
      } catch (error) {
        // Ignore
      }

      syncProgressUI();
      applyActiveLearnFilter();

      // If on quiz page, refresh saved score badges
      if (typeof window.renderQuizTopicGrid === "function") {
        window.renderQuizTopicGrid();
      }
      showToast("All saved progress has been reset.");
    });
  });

  // Quiz-only reset button on quiz.html so lesson progress stays intact
  document.querySelectorAll("[data-reset-quizzes]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const confirmed = window.confirm(
        "Reset all saved quiz scores in this browser? Your completed lessons will stay saved."
      );
      if (!confirmed) return;

      try {
        localStorage.removeItem(QUIZ_SCORES_KEY);
      } catch (error) {
        // Ignore
      }

      syncProgressUI();
      if (typeof window.renderQuizTopicGrid === "function") {
        window.renderQuizTopicGrid();
      }
      showToast("Saved quiz scores have been reset.");
    });
  });
}

/* ---------------------------------------------------------------------
   10. SMOOTH SCROLL REVEAL
   --------------------------------------------------------------------- */
function setupScrollReveal() {
  const elements = document.querySelectorAll(".reveal");
  if (!elements.length) return;

  const revealVisible = () => {
    elements.forEach((el) => {
      if (el.getBoundingClientRect().top <= window.innerHeight + 60) {
        el.classList.add("visible");
      }
    });
  };

  if (!("IntersectionObserver" in window)) {
    elements.forEach((el) => el.classList.add("visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
          entry.target.classList.add("visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05 }
  );

  elements.forEach((el) => observer.observe(el));
  window.addEventListener("scroll", revealVisible, { passive: true });
  revealVisible();
}

/* ---------------------------------------------------------------------
   11. AUTOMATIC FOOTER COPYRIGHT YEAR
   --------------------------------------------------------------------- */
function updateFooterYear() {
  document.querySelectorAll(".current-year").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
}
