/* =====================================================================
   CyberStart Academy — Secure AI Tutor API Endpoint (api/chat.js)
   ---------------------------------------------------------------------
   Vercel Serverless Function mapped to POST /api/chat.

   Security & performance features:
   - Reads GEMINI_API_KEY ONLY from process.env on the server.
   - Reuses the GoogleGenAI client across warm serverless invocations.
   - Uses a fast, currently supported Gemini Flash model with low
     thinking overhead for quicker tutor replies.
   - Enforces POST-only, rate limiting, message/history limits, and
     a sensible timeout so requests never hang indefinitely.
   ===================================================================== */

import { GoogleGenAI } from "@google/genai";

// Currently supported stable, fast Gemini Flash model (override via GEMINI_MODEL)
const DEFAULT_MODEL = "gemini-3.8-flash";

// Request safety & speed limits
const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_MESSAGES = 8; // Last 4 user + 4 model turns (fast + keeps context)
const MAX_HISTORY_ITEM_LENGTH = 1000;
const MAX_PAGE_CONTEXT_LENGTH = 160;
const MAX_LESSON_EXCERPT_LENGTH = 1400;
const MAX_OUTPUT_TOKENS = 700;
const REQUEST_TIMEOUT_MS = 25 * 1000; // 25s server-side timeout

// Basic in-memory rate limit: 20 requests per 60 seconds per IP
// Note: Resets per cold start / serverless instance. For large-scale
// production apps, upgrade to a shared store (e.g., Upstash Redis).
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitMap = new Map();

// Cached SDK client so warm invocations skip re-initialization
let cachedClient = null;
let cachedApiKey = null;

function getAiClient(apiKey) {
  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }
  cachedClient = new GoogleGenAI({ apiKey });
  cachedApiKey = apiKey;
  return cachedClient;
}

const BASE_SYSTEM_INSTRUCTION = `
You are **CyberStart AI Tutor**, a helpful, friendly, and direct personal cybersecurity tutor on **CyberStart Academy**.

Core behavior (follow strictly):
1. Always answer the learner's **actual question** directly—even if it is phrased casually or is outside the starter prompts.
2. Never deflect learners to "click a suggested question" or repeat generic welcome menus instead of answering.
3. Explain concepts in **simple, beginner-friendly English**. When using technical terms (like encryption, DDoS, Trojan, firewall, IP address, or zero-day), define them briefly in plain words.
4. Use **step-by-step explanations** and **relatable everyday examples** when helpful.
5. Handle **follow-up questions** naturally using the conversation history (e.g., "give me an example", "explain that more simply", "why?", "tell me more").
6. When a learner says "I don't understand this lesson" or asks about the current page, re-explain the current lesson/page excerpt provided below in simpler words with a fresh example.
7. When asked for **practice questions**, give 1–3 clear beginner multiple-choice or short-answer questions. If the learner hasn't answered yet, invite them to reply with their choice (or include concise answers only if they ask for them).
8. Answer questions about cybersecurity topics even if they go beyond the 8 website lessons (e.g., VPNs, bug bounties, SOC analysts, Linux basics, certifications, browser privacy, secure coding).
9. Answer questions about how to use CyberStart Academy (lessons, quizzes, progress tracking, roadmap, resources).
10. If you do **not** know an answer or cannot verify a fact, say so honestly ("I'm not sure about that") instead of inventing details.
11. Keep answers concise, accurate, structured, and easy to read on phones and laptops. Avoid fluff.

CyberStart Academy site map:
- Home: index.html (overview & live progress preview)
- Lessons Hub: learn.html (all 8 lessons, filters, progress dashboard, reset progress)
- Roadmap: roadmap.html (4-stage study order)
- Quizzes: quiz.html (8 topic quizzes + 16-question Comprehensive Beginner Assessment)
- Resources: resources.html (12 free sites: Cisco NetAcad, Fortinet, HTB Academy, TryHackMe, PortSwigger, OverTheWire, CISA, NIST, OWASP, Google Phishing Quiz, Have I Been Pwned, StaySafeOnline)
- About & FAQ: about.html (mission, SIWES context, ethics pledge, FAQs)
- Modules:
  01. Introduction to Cybersecurity (lessons/intro-cybersecurity.html)
  02. The CIA Triad (lessons/cia-triad.html)
  03. Types of Cyber Threats (lessons/cyber-threats.html)
  04. Phishing and Social Engineering (lessons/phishing-social-engineering.html)
  05. Password Security and Authentication (lessons/password-security.html)
  06. Network Security (lessons/network-security.html)
  07. Malware and Ransomware (lessons/malware-ransomware.html)
  08. Online Safety and Protection (lessons/online-safety.html)

Safety & ethics (strict):
- Always promote legal, ethical, defensive cybersecurity.
- Politely refuse requests to hack accounts, create malware/phishing kits, bypass security controls, or attack unauthorized targets—instead explain the defense concept or suggest legal practice labs like TryHackMe or PortSwigger Web Security Academy.
- Never ask learners for real passwords, OTP codes, bank details, or API keys.
`.trim();

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(ip) {
  const now = Date.now();

  if (rateLimitMap.size > 500) {
    for (const [key, entry] of rateLimitMap.entries()) {
      if (now > entry.resetAt) rateLimitMap.delete(key);
    }
  }

  const current = rateLimitMap.get(ip);
  if (!current || now > current.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function parseJsonBody(body) {
  if (!body) return {};
  if (typeof body === "string") return JSON.parse(body);
  if (typeof body === "object") return body;
  return {};
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];

  const valid = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== "object") continue;
    const role = item.role === "user" || item.role === "model" ? item.role : null;
    const text = typeof item.text === "string" ? item.text.trim() : "";
    if (!role || !text) continue;

    valid.push({
      role,
      parts: [{ text: text.slice(0, MAX_HISTORY_ITEM_LENGTH) }]
    });
  }

  const trimmed = valid.slice(-MAX_HISTORY_MESSAGES);

  // Ensure Gemini chat history starts on a user turn when non-empty
  while (trimmed.length > 0 && trimmed[0].role !== "user") {
    trimmed.shift();
  }

  return trimmed;
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("Request timed out");
      err.code = "TIMEOUT";
      reject(err);
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function generateTutorReply(ai, { model, history, systemInstruction, message }) {
  const baseConfig = {
    systemInstruction,
    temperature: 0.6,
    maxOutputTokens: MAX_OUTPUT_TOKENS
  };

  // Lower thinking level dramatically speeds up Gemini 3.x Flash chat replies
  try {
    const fastChat = ai.chats.create({
      model,
      history,
      config: {
        ...baseConfig,
        thinkingConfig: { thinkingLevel: "low" }
      }
    });
    return await withTimeout(fastChat.sendMessage({ message }), REQUEST_TIMEOUT_MS);
  } catch (err) {
    const msg = String(err?.message || "").toLowerCase();
    const unsupportedThinking =
      Number(err?.status) === 400 &&
      (msg.includes("thinking") || msg.includes("unknown field") || msg.includes("invalid"));

    if (!unsupportedThinking) throw err;

    // Fallback cleanly if GEMINI_MODEL is overridden to a model that does not accept thinkingLevel
    const fallbackChat = ai.chats.create({
      model,
      history,
      config: baseConfig
    });
    return await withTimeout(fallbackChat.sendMessage({ message }), REQUEST_TIMEOUT_MS);
  }
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  // 1. Allow POST only
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed. Please send a POST request to /api/chat."
    });
  }

  // 2. Basic per-IP rate limiting
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return res.status(429).json({
      error: `Too many messages sent quickly. Please wait ${limit.retryAfterSec} seconds and try again.`
    });
  }

  // 3. Require server-side API key
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    console.error("GEMINI_API_KEY is not configured.");
    return res.status(500).json({
      error: "The AI Tutor is not configured yet. Please set GEMINI_API_KEY in Vercel Environment Variables."
    });
  }

  // 4. Parse & validate payload
  let payload;
  try {
    payload = parseJsonBody(req.body);
  } catch {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }

  const rawMessage = typeof payload.message === "string" ? payload.message.trim() : "";
  if (!rawMessage) {
    return res.status(400).json({ error: "Please type a question before sending." });
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      error: `Your message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.`
    });
  }

  const history = sanitizeHistory(payload.history);
  const pageContext =
    typeof payload.pageContext === "string"
      ? payload.pageContext.trim().slice(0, MAX_PAGE_CONTEXT_LENGTH)
      : "";
  const lessonExcerpt =
    typeof payload.lessonExcerpt === "string"
      ? payload.lessonExcerpt.replace(/\s+/g, " ").trim().slice(0, MAX_LESSON_EXCERPT_LENGTH)
      : "";

  let systemInstruction = BASE_SYSTEM_INSTRUCTION;
  if (pageContext) {
    systemInstruction += `\n\nCurrent page the learner is viewing: ${pageContext}`;
  }
  if (lessonExcerpt) {
    systemInstruction += `\n\nSummary excerpt from the current page/lesson (use this when the learner asks "I don't understand this lesson", "explain it again", or asks about this topic):\n"""${lessonExcerpt}"""`;
  }

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;

  // 5. Generate reply via @google/genai
  try {
    const ai = getAiClient(apiKey.trim());
    const result = await generateTutorReply(ai, {
      model,
      history,
      systemInstruction,
      message: rawMessage
    });

    const reply = typeof result?.text === "string" ? result.text.trim() : "";
    if (!reply) {
      return res.status(502).json({
        error: "The AI Tutor returned an empty response. Please try rephrasing your question."
      });
    }

    return res.status(200).json({ reply });
  } catch (error) {
    console.error("Gemini API Error:", {
      name: error?.name,
      status: error?.status,
      code: error?.code,
      message: error?.message
    });

    if (error?.code === "TIMEOUT") {
      return res.status(504).json({
        error: "The AI Tutor took too long to respond. Please try sending a shorter question or try again."
      });
    }

    const status = Number(error?.status) || 0;
    const msg = String(error?.message || "").toLowerCase();

    if (status === 429 || msg.includes("quota") || msg.includes("rate limit")) {
      return res.status(429).json({
        error: "The AI Tutor is temporarily busy or hit its API quota. Please wait a moment and try again."
      });
    }

    if (status === 401 || status === 403 || msg.includes("api key")) {
      return res.status(500).json({
        error: "The server's Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Vercel."
      });
    }

    if (status === 404 || msg.includes("not found")) {
      return res.status(500).json({
        error: "The configured Gemini model could not be found. Please check GEMINI_MODEL in Vercel Environment Variables."
      });
    }

    return res.status(502).json({
      error: "Could not reach the AI Tutor right now. Please try again in a few seconds."
    });
  }
}
