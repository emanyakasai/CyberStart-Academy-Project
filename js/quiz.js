/* =====================================================================
   CyberStart Academy — Interactive Quiz Engine (js/quiz.js)
   ---------------------------------------------------------------------
   Powers quiz.html:
   - Shows all 8 topic quizzes + 1 comprehensive Final Assessment
   - Displays each question one at a time with instant feedback
   - Explains why each answer is right or wrong
   - Calculates final score, saves best score in localStorage, and
     shows a clear answer review screen
   ===================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const topicGrid = document.getElementById("quizTopicGrid");
  if (!topicGrid || !window.CYBERSTART_DATA) return;

  const selectionView = document.getElementById("quizSelectionView");
  const runnerView = document.getElementById("quizRunnerView");
  const runnerCard = document.getElementById("quizRunnerCard");
  const startFinalBtn = document.getElementById("startFinalExamBtn");
  const finalScorePill = document.getElementById("finalExamScorePill");

  const { lessons, quizBank } = window.CYBERSTART_DATA;

  let currentQuizId = null;
  let currentQuizTitle = "";
  let currentQuestions = [];
  let currentIndex = 0;
  let score = 0;
  let userAnswers = [];

  // Build the combined 16-question final exam (2 questions per lesson topic)
  function buildFinalExamQuestions() {
    const combined = [];
    lessons.forEach((lesson) => {
      const topic = quizBank[lesson.id];
      if (!topic) return;
      topic.questions.slice(0, 2).forEach((q) => {
        combined.push({ ...q, topicLabel: lesson.shortTitle });
      });
    });
    return combined;
  }

  // Render the topic cards with saved best scores
  window.renderQuizTopicGrid = function renderQuizTopicGrid() {
    const savedScores = window.CyberStartProgress.getQuizScores();

    // Update final exam badge
    if (finalScorePill) {
      const bestFinal = savedScores["final-exam"];
      if (bestFinal) {
        finalScorePill.textContent = `Best: ${bestFinal.score}/${bestFinal.total} (${bestFinal.percent}%)`;
        finalScorePill.classList.add("has-score");
      } else {
        finalScorePill.textContent = "Not attempted yet";
        finalScorePill.classList.remove("has-score");
      }
    }

    topicGrid.innerHTML = "";
    lessons.forEach((lesson) => {
      const topic = quizBank[lesson.id];
      if (!topic) return;
      const best = savedScores[lesson.id];

      const card = document.createElement("article");
      card.className = `course-card ${best && best.percent >= 67 ? "completed" : ""}`;
      card.innerHTML = `
        <div class="card-top">
          <span class="level-badge ${best ? "done-badge" : "beginner"}">
            ${best ? `Best: ${best.percent}%` : `${topic.questions.length} Questions`}
          </span>
          <span class="duration">Module ${lesson.number}</span>
        </div>
        <h3>${escapeHtml(topic.title.replace(" Quiz", ""))}</h3>
        <p>${escapeHtml(topic.description)}</p>
        <div class="card-footer">
          <button type="button" class="btn btn-primary btn-sm" data-start-quiz="${lesson.id}">
            ${best ? "Retake Quiz" : "Start Quiz"}
          </button>
          <a href="${lesson.href}" class="course-link">Review Lesson →</a>
        </div>
      `;
      topicGrid.appendChild(card);
    });
  };

  function startQuiz(quizId) {
    currentQuizId = quizId;
    currentIndex = 0;
    score = 0;
    userAnswers = [];

    if (quizId === "final-exam") {
      currentQuizTitle = "Comprehensive Beginner Assessment";
      currentQuestions = buildFinalExamQuestions();
    } else {
      const topic = quizBank[quizId];
      if (!topic) return;
      currentQuizTitle = topic.title;
      currentQuestions = topic.questions.map((q) => ({ ...q }));
    }

    selectionView.classList.add("hidden");
    runnerView.classList.remove("hidden");
    renderQuestion();
    runnerView.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderQuestion() {
    const q = currentQuestions[currentIndex];
    const total = currentQuestions.length;
    const progressPercent = Math.round(((currentIndex) / total) * 100);
    const letters = ["A", "B", "C", "D"];

    runnerCard.innerHTML = `
      <div class="quiz-runner-top">
        <span class="quiz-runner-title">${escapeHtml(currentQuizTitle)}${q.topicLabel ? ` • ${escapeHtml(q.topicLabel)}` : ""}</span>
        <span class="quiz-counter">Question ${currentIndex + 1} of ${total}</span>
      </div>
      <div class="progress-track" role="progressbar" aria-valuenow="${progressPercent}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill" style="width: ${progressPercent}%"></div>
      </div>

      <h2 class="quiz-question-text">${escapeHtml(q.question)}</h2>

      <div class="quiz-options" id="activeQuizOptions">
        ${q.options
          .map(
            (opt, idx) => `
          <button type="button" class="quiz-option" data-option-index="${idx}">
            <span class="option-letter">${letters[idx]}</span>
            <span>${escapeHtml(opt)}</span>
          </button>`
          )
          .join("")}
      </div>

      <div id="activeQuizFeedback" class="quiz-feedback hidden" role="status" aria-live="polite"></div>

      <div class="quiz-runner-footer">
        <button type="button" class="btn btn-secondary btn-sm" id="backToQuizzesBtn">← All Quizzes</button>
        <button type="button" class="btn btn-primary btn-sm hidden" id="nextQuestionBtn">
          ${currentIndex + 1 < total ? "Next Question →" : "See Final Score →"}
        </button>
      </div>
    `;

    document.getElementById("backToQuizzesBtn").addEventListener("click", returnToSelection);

    const optionButtons = runnerCard.querySelectorAll("[data-option-index]");
    const feedbackBox = document.getElementById("activeQuizFeedback");
    const nextBtn = document.getElementById("nextQuestionBtn");

    optionButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosenIndex = Number(btn.dataset.optionIndex);
        const isCorrect = chosenIndex === q.answer;

        if (isCorrect) score++;
        userAnswers.push({
          question: q.question,
          chosen: q.options[chosenIndex],
          correct: q.options[q.answer],
          isCorrect,
          explanation: q.explanation
        });

        optionButtons.forEach((optBtn, idx) => {
          optBtn.disabled = true;
          if (idx === q.answer) optBtn.classList.add("correct");
          if (idx === chosenIndex && !isCorrect) optBtn.classList.add("incorrect");
        });

        feedbackBox.className = `quiz-feedback ${isCorrect ? "correct" : "incorrect"}`;
        feedbackBox.innerHTML = `<strong>${isCorrect ? "Correct!" : "Incorrect."}</strong> ${escapeHtml(q.explanation)}`;
        nextBtn.classList.remove("hidden");
      });
    });

    nextBtn.addEventListener("click", () => {
      currentIndex++;
      if (currentIndex < currentQuestions.length) {
        renderQuestion();
      } else {
        renderResults();
      }
    });
  }

  function renderResults() {
    const total = currentQuestions.length;
    const percent = Math.round((score / total) * 100);

    // Save best score in localStorage
    window.CyberStartProgress.saveQuizScore(currentQuizId, score, total);
    if (typeof window.CyberStartProgress.getQuizScores === "function") {
      // Refresh top dashboard quiz counter & grammar text
      const totalTaken = Object.keys(window.CyberStartProgress.getQuizScores()).length;
      document.querySelectorAll("[data-quiz-count]").forEach((el) => { el.textContent = String(totalTaken); });
      document.querySelectorAll("[data-quiz-count-text]").forEach((el) => {
        const noun = totalTaken === 1 ? "quiz" : "quizzes";
        el.textContent = `${totalTaken} ${noun} completed so far`;
      });
    }

    let message = "Good effort! Review the lesson and try again to strengthen your skills.";
    if (percent === 100) {
      message = "Perfect score! You nailed every question on this topic.";
    } else if (percent >= 70) {
      message = "Great job! You have a solid beginner grasp of this topic.";
    }

    const reviewHtml = userAnswers
      .map(
        (item, i) => `
      <div class="review-item ${item.isCorrect ? "ok" : "bad"}">
        <strong>${i + 1}. ${escapeHtml(item.question)}</strong>
        <div>Your answer: ${escapeHtml(item.chosen)} ${item.isCorrect ? "✓" : "✗"}</div>
        ${!item.isCorrect ? `<div>Correct answer: <em>${escapeHtml(item.correct)}</em></div>` : ""}
        <div style="color: var(--text-muted); margin-top: 4px;">${escapeHtml(item.explanation)}</div>
      </div>`
      )
      .join("");

    runnerCard.innerHTML = `
      <div class="quiz-result-box">
        <span class="section-tag">Quiz Complete</span>
        <div class="score-circle" style="border-color: ${percent >= 70 ? "var(--success)" : "var(--purple)"}">
          <div>
            <strong>${percent}%</strong>
            <span>${score} / ${total}</span>
          </div>
        </div>
        <h2 style="margin-bottom: 8px;">${escapeHtml(currentQuizTitle)}</h2>
        <p style="color: var(--text-soft); max-width: 520px; margin: 0 auto 24px;">${message}</p>
        <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 12px;">
          <button type="button" class="btn btn-primary" id="retakeQuizBtn">Retake Quiz</button>
          <button type="button" class="btn btn-secondary" id="chooseAnotherQuizBtn">Choose Another Quiz</button>
        </div>
        <div class="quiz-review-list">
          <h3 style="font-size: 1.05rem; margin-bottom: 4px;">Answer Review</h3>
          ${reviewHtml}
        </div>
      </div>
    `;

    document.getElementById("retakeQuizBtn").addEventListener("click", () => startQuiz(currentQuizId));
    document.getElementById("chooseAnotherQuizBtn").addEventListener("click", returnToSelection);
    window.CyberStartProgress.showToast(`Score saved: ${score}/${total} (${percent}%)`);
  }

  function returnToSelection() {
    runnerView.classList.add("hidden");
    selectionView.classList.remove("hidden");
    window.renderQuizTopicGrid();
    selectionView.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Event listeners
  topicGrid.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-start-quiz]");
    if (!btn) return;
    startQuiz(btn.dataset.startQuiz);
  });

  if (startFinalBtn) {
    startFinalBtn.addEventListener("click", () => startQuiz("final-exam"));
  }

  // Initial render
  window.renderQuizTopicGrid();

  // Auto-open a quiz if someone links directly like quiz.html?topic=phishing-social-engineering
  const params = new URLSearchParams(window.location.search);
  const requestedTopic = params.get("topic");
  if (requestedTopic && (requestedTopic === "final-exam" || quizBank[requestedTopic])) {
    startQuiz(requestedTopic);
  }
});
