/* =====================================================================
   CyberStart Academy — Floating AI Tutor Widget (js/chat.js)
   ---------------------------------------------------------------------
   Adds a responsive AI-powered cybersecurity tutor to every page.
   Communicates ONLY with our secure server endpoint: POST /api/chat.
   No API key ever exists in this browser file.
   ===================================================================== */

(function () {
  const CHAT_STORAGE_KEY = "cyberstart_tutor_history";
  const MAX_STORED_MESSAGES = 12; // Matches backend history limit
  const MAX_INPUT_LENGTH = 2000;
  const API_ENDPOINT = "/api/chat";

  const QUICK_PROMPTS = [
    "Explain phishing simply",
    "Give me a practice question",
    "Which lesson should I start with?"
  ];

  // Wait until DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTutorWidget);
  } else {
    initTutorWidget();
  }

  function loadHistory() {
    try {
      const saved = sessionStorage.getItem(CHAT_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            (item.role === "user" || item.role === "model") &&
            typeof item.text === "string" &&
            item.text.trim()
        )
        .slice(-MAX_STORED_MESSAGES);
    } catch {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      sessionStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify(history.slice(-MAX_STORED_MESSAGES))
      );
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }
  }

  function getPageContext() {
    const h1 = document.querySelector("main h1");
    const title = h1 ? h1.textContent.replace(/\s+/g, " ").trim() : document.title;
    return `${title} (${window.location.pathname.split("/").pop() || "index.html"})`.slice(
      0,
      160
    );
  }

  // Escape HTML first so AI output can never inject scripts or unsafe markup
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Lightweight, XSS-safe formatting for plain English tutor replies
  function formatMessageText(rawText) {
    const escaped = escapeHtml(rawText);

    // Inline bold and inline code
    const applyInline = (line) =>
      line
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

    const lines = escaped.split(/\r?\n/);
    const htmlParts = [];
    let listType = null; // "ul" | "ol" | null

    const closeList = () => {
      if (listType) {
        htmlParts.push(`</${listType}>`);
        listType = null;
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();

      if (!line) {
        closeList();
        continue;
      }

      const ulMatch = line.match(/^[-*•]\s+(.+)/);
      if (ulMatch) {
        if (listType !== "ul") {
          closeList();
          htmlParts.push("<ul>");
          listType = "ul";
        }
        htmlParts.push(`<li>${applyInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = line.match(/^\d+\.\s+(.+)/);
      if (olMatch) {
        if (listType !== "ol") {
          closeList();
          htmlParts.push("<ol>");
          listType = "ol";
        }
        htmlParts.push(`<li>${applyInline(olMatch[1])}</li>`);
        continue;
      }

      closeList();
      htmlParts.push(`<p>${applyInline(line)}</p>`);
    }

    closeList();
    return htmlParts.join("") || `<p>${applyInline(escaped)}</p>`;
  }

  function initTutorWidget() {
    // Prevent duplicate injection
    if (document.getElementById("cyberTutorLauncher")) return;

    let history = loadHistory();
    let isSending = false;

    // 1. Build widget markup
    const launcher = document.createElement("button");
    launcher.id = "cyberTutorLauncher";
    launcher.className = "tutor-launcher";
    launcher.type = "button";
    launcher.setAttribute("aria-label", "Open AI Cybersecurity Tutor");
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-controls", "cyberTutorPanel");
    launcher.innerHTML = `
      <span class="tutor-launcher-icon" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
      </span>
      <span class="tutor-launcher-label">Ask AI Tutor</span>
    `;

    const panel = document.createElement("section");
    panel.id = "cyberTutorPanel";
    panel.className = "tutor-panel hidden";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "CyberStart AI Cybersecurity Tutor");
    panel.innerHTML = `
      <header class="tutor-header">
        <div class="tutor-header-info">
          <span class="tutor-avatar" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              <path d="M9 12l2 2 4-4"></path>
            </svg>
          </span>
          <div>
            <h2>CyberStart AI Tutor</h2>
            <p><span class="tutor-status-dot" aria-hidden="true"></span>Beginner-friendly • Ethics first</p>
          </div>
        </div>
        <div class="tutor-header-actions">
          <button type="button" class="tutor-icon-btn" id="tutorClearBtn" title="Clear chat" aria-label="Clear chat history">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
              <path d="M10 11v6"></path>
              <path d="M14 11v6"></path>
            </svg>
          </button>
          <button type="button" class="tutor-icon-btn" id="tutorCloseBtn" title="Close tutor" aria-label="Close AI Tutor">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </header>

      <div class="tutor-messages" id="tutorMessages" aria-live="polite"></div>

      <div class="tutor-quick-prompts" id="tutorQuickPrompts">
        ${QUICK_PROMPTS.map(
          (prompt) =>
            `<button type="button" class="tutor-chip" data-quick-prompt="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>`
        ).join("")}
      </div>

      <div class="tutor-validation hidden" id="tutorValidation" role="alert"></div>

      <form class="tutor-form" id="tutorForm" novalidate>
        <textarea
          id="tutorInput"
          class="tutor-input"
          rows="1"
          maxlength="${MAX_INPUT_LENGTH}"
          placeholder="Ask anything about cybersecurity..."
          aria-label="Ask the AI Tutor a question"
        ></textarea>
        <button type="submit" class="tutor-send-btn" id="tutorSendBtn" aria-label="Send message">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </form>
      <p class="tutor-disclaimer">Never share real passwords or private keys. AI answers are for educational guidance.</p>
    `;

    document.body.appendChild(launcher);
    document.body.appendChild(panel);

    const messagesEl = panel.querySelector("#tutorMessages");
    const quickPromptsEl = panel.querySelector("#tutorQuickPrompts");
    const validationEl = panel.querySelector("#tutorValidation");
    const formEl = panel.querySelector("#tutorForm");
    const inputEl = panel.querySelector("#tutorInput");
    const sendBtn = panel.querySelector("#tutorSendBtn");
    const closeBtn = panel.querySelector("#tutorCloseBtn");
    const clearBtn = panel.querySelector("#tutorClearBtn");

    function scrollToBottom() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function showValidation(text) {
      if (!text) {
        validationEl.textContent = "";
        validationEl.classList.add("hidden");
        return;
      }
      validationEl.textContent = text;
      validationEl.classList.remove("hidden");
    }

    function appendMessage(role, text, isError = false) {
      const bubble = document.createElement("div");
      bubble.className = `tutor-msg ${
        role === "user" ? "tutor-msg-user" : isError ? "tutor-msg-error" : "tutor-msg-bot"
      }`;
      bubble.innerHTML = role === "user" ? `<p>${escapeHtml(text)}</p>` : formatMessageText(text);
      messagesEl.appendChild(bubble);
      scrollToBottom();
      return bubble;
    }

    function showTypingIndicator() {
      const el = document.createElement("div");
      el.id = "tutorTyping";
      el.className = "tutor-msg tutor-msg-bot tutor-typing";
      el.setAttribute("aria-label", "AI Tutor is thinking");
      el.innerHTML = `<span></span><span></span><span></span>`;
      messagesEl.appendChild(el);
      scrollToBottom();
    }

    function removeTypingIndicator() {
      const el = document.getElementById("tutorTyping");
      if (el) el.remove();
    }

    function renderInitialMessages() {
      messagesEl.innerHTML = "";
      appendMessage(
        "model",
        "Hi! I'm your **CyberStart AI Tutor**. Ask me to explain any lesson in simple English, give real-world examples, or quiz you with practice questions."
      );

      if (history.length > 0) {
        quickPromptsEl.classList.add("hidden");
        history.forEach((item) => appendMessage(item.role, item.text));
      } else {
        quickPromptsEl.classList.remove("hidden");
      }
    }

    function openPanel() {
      panel.classList.remove("hidden");
      launcher.classList.add("hidden");
      launcher.setAttribute("aria-expanded", "true");
      scrollToBottom();
      setTimeout(() => inputEl.focus(), 60);
    }

    function closePanel() {
      panel.classList.add("hidden");
      launcher.classList.remove("hidden");
      launcher.setAttribute("aria-expanded", "false");
    }

    function setSendingState(sending) {
      isSending = sending;
      inputEl.disabled = sending;
      sendBtn.disabled = sending;
      if (sending) {
        showTypingIndicator();
      } else {
        removeTypingIndicator();
      }
    }

    async function sendMessage(rawText) {
      if (isSending) return;

      const text = rawText.trim();
      if (!text) {
        showValidation("Please type a question before sending.");
        inputEl.focus();
        return;
      }

      if (text.length > MAX_INPUT_LENGTH) {
        showValidation(`Please keep your question under ${MAX_INPUT_LENGTH} characters.`);
        return;
      }

      showValidation("");
      quickPromptsEl.classList.add("hidden");
      inputEl.value = "";
      inputEl.style.height = "auto";

      // Friendly notice when opened directly via file:// (serverless API requires HTTP server)
      if (window.location.protocol === "file:") {
        appendMessage("user", text);
        appendMessage(
          "model",
          "The AI Tutor needs to run on your deployed **Vercel site** or locally via `vercel dev` so the secure `/api/chat` backend can keep your API key safe.",
          true
        );
        return;
      }

      const historyToSend = history.slice(-MAX_STORED_MESSAGES);
      appendMessage("user", text);
      setSendingState(true);

      try {
        const response = await fetch(API_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyToSend,
            pageContext: getPageContext()
          })
        });

        let data = {};
        try {
          data = await response.json();
        } catch {
          data = {};
        }

        if (!response.ok) {
          const serverError =
            data.error ||
            "The AI Tutor is unavailable right now. Please try again shortly.";
          setSendingState(false);
          appendMessage("model", serverError, true);
          return;
        }

        const reply = typeof data.reply === "string" ? data.reply.trim() : "";
        setSendingState(false);

        if (!reply) {
          appendMessage(
            "model",
            "I received an empty reply. Please try asking your question again.",
            true
          );
          return;
        }

        appendMessage("model", reply);

        // Save both turns only after a successful reply
        history.push({ role: "user", text });
        history.push({ role: "model", text: reply });
        history = history.slice(-MAX_STORED_MESSAGES);
        saveHistory(history);
      } catch {
        setSendingState(false);
        appendMessage(
          "model",
          "Network error: Could not connect to `/api/chat`. Check your internet connection, or confirm you are running on Vercel / `vercel dev`.",
          true
        );
      } finally {
        inputEl.focus();
      }
    }

    // Event listeners
    launcher.addEventListener("click", openPanel);
    closeBtn.addEventListener("click", closePanel);

    clearBtn.addEventListener("click", () => {
      if (isSending) return;
      history = [];
      saveHistory(history);
      showValidation("");
      renderInitialMessages();
      if (window.CyberStartProgress && typeof window.CyberStartProgress.showToast === "function") {
        window.CyberStartProgress.showToast("AI Tutor chat cleared.");
      }
    });

    formEl.addEventListener("submit", (event) => {
      event.preventDefault();
      sendMessage(inputEl.value);
    });

    inputEl.addEventListener("input", () => {
      if (validationEl.textContent && inputEl.value.trim()) {
        showValidation("");
      }
      inputEl.style.height = "auto";
      inputEl.style.height = `${Math.min(inputEl.scrollHeight, 110)}px`;
    });

    inputEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage(inputEl.value);
      }
    });

    quickPromptsEl.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-quick-prompt]");
      if (!chip) return;
      sendMessage(chip.dataset.quickPrompt);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !panel.classList.contains("hidden")) {
        closePanel();
      }
    });

    // Initial render
    renderInitialMessages();
  }
})();
