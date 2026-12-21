# CyberStart Academy

A beginner-friendly cybersecurity learning platform built for a **SIWES** project using HTML5, CSS3, Vanilla JavaScript, and a secure **Google Gemini AI Tutor** powered by a Vercel Serverless Function.

---

## Features

* **8 Complete Beginner Lessons** (`lessons/`): Introduction to Cybersecurity, The CIA Triad, Types of Cyber Threats, Phishing & Social Engineering, Password Security & Authentication, Network Security, Malware & Ransomware, and Online Safety & Protection.
* **Interactive Quizzes** (`quiz.html`): 8 topic quizzes (24 questions) plus a 16-question Comprehensive Beginner Assessment with instant explanations and saved best scores.
* **Progress Tracking**: Mark lessons complete across Home, Lessons Hub, Roadmap, and Lesson sidebars (saved automatically in browser `localStorage`).
* **Learning Roadmap** (`roadmap.html`): 4-stage visual study path showing what to learn first and next.
* **Curated Free Resources** (`resources.html`): 12 real, free cybersecurity websites with category filters.
* **About & FAQ** (`about.html`): Project purpose, ethical learning pledge, and accordion FAQ.
* **Floating AI Cybersecurity Tutor** (`js/chat.js` + `api/chat.js`): Available on every page to explain concepts in simple English, give examples, answer follow-up questions, create practice questions, and help beginners navigate the site.

---

## Project Structure

```text
CyberStart-Academy-Project/
├── api/
│   └── chat.js            # Secure Vercel Serverless Function (POST /api/chat)
├── css/
│   └── style.css          # Shared dark navy / blue / purple responsive styles
├── js/
│   ├── data.js            # Lesson metadata & quiz question bank
│   ├── main.js            # Navigation, progress tracking, filters, FAQ
│   ├── quiz.js            # Interactive quiz engine
│   └── chat.js            # Floating AI Tutor chat widget
├── lessons/               # 8 beginner lesson HTML pages
├── index.html             # Home page
├── learn.html             # Lessons Hub & progress dashboard
├── roadmap.html           # Interactive 4-stage roadmap
├── quiz.html              # Quiz Center
├── resources.html         # Curated free learning links
├── about.html             # About, ethics pledge & FAQ
├── package.json           # Node ESM config & @google/genai SDK
├── .env.example           # Safe environment variable template
└── .gitignore             # Blocks .env files, node_modules, and .vercel
```

---

## AI Tutor Setup & Security

The AI Tutor uses the official **`@google/genai`** JavaScript SDK inside a **server-side Vercel API endpoint** (`api/chat.js`).

* Default model: **`gemini-3.5-flash-lite`** (fast, low-latency Flash-Lite model; override optionally with `GEMINI_MODEL`).
* The secret API key is read **only** from `process.env.GEMINI_API_KEY` on the server and is **never** included in frontend files or GitHub.
* Uses stateless `ai.models.generateContent`, cached SDK client reuse, `httpOptions.timeout` (`20s`), and safe structured server logs (`requestId`, `durationMs`, `model`, `providerStatus`, `providerCode` — never API keys).
* Includes method checks (`POST` only), empty/oversized message validation, conversation history cap (last 6 messages), `900`-char lesson excerpt cap, `550` max output tokens, `28s` client timeout, and basic in-memory per-IP rate limiting (20 requests / 60 seconds per warm serverless instance).

> **Note on rate limiting:** In-memory rate limiting resets when a serverless instance restarts and does not share counters across multiple instances. For large-scale production use, upgrade to a shared store such as Upstash Redis or Vercel KV.

---

## Deploy to Vercel (Recommended)

1. Get a Gemini API key from **Google AI Studio** (`https://aistudio.google.com/`).
2. Push this project to your connected GitHub repository (**double-check** that `.env` and `.env.local` are NOT staged or pushed — `.gitignore` blocks them automatically).
3. Open your project in the **Vercel Dashboard**.
4. Go to **Settings → General → Node.js Version** and ensure **22.x** (or newer) is selected (required by `@google/genai` v3.x).
5. Go to **Settings → Environment Variables** and add:
   * **Name:** `GEMINI_API_KEY`
   * **Value:** your Gemini API key
   * **Environments:** Production, Preview, and Development
   * *(Optional)* **Name:** `GEMINI_MODEL` — e.g. `gemini-flash-lite-latest` or `gemini-3.8-flash` if you want to override the default `gemini-3.5-flash-lite`.
6. Trigger a **Redeploy** in Vercel so the new environment variable is loaded into `/api/chat`.
7. Open your live Vercel URL, click **Ask AI Tutor** in the bottom-right corner, and send a test question to confirm real Gemini API replies work.

---

## Run Locally (With AI Tutor)

Because `/api/chat` is a Vercel Serverless Function, opening `index.html` directly via `file://` works for all lessons, quizzes, and progress tracking, **but the AI Tutor requires Vercel or `vercel dev`**.

1. Install **Node.js 22 LTS** or newer.
2. In the project root folder, install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` and paste your real key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   ```
4. Install and start the Vercel local dev server:
   ```bash
   npm install -g vercel
   vercel dev
   ```
5. Open the local URL shown in the terminal (usually `http://localhost:3000`).

---

## Ethical Use Notice

CyberStart Academy is strictly for legal, educational, and defensive cybersecurity learning. Never attempt to access or test systems without explicit written permission.
