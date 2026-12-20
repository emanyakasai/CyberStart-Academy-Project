/* =====================================================================
   CyberStart Academy — Secure AI Tutor API Endpoint (api/chat.js)
   ---------------------------------------------------------------------
   Vercel Serverless Function mapped to POST /api/chat.

   Security notes:
   - Reads GEMINI_API_KEY ONLY from process.env on the server.
   - Never exposes the API key to browsers or frontend files.
   - Validates request method, payload shape, message size, and history.
   - Includes basic per-IP rate limiting (in-memory per warm instance).
   ===================================================================== */

import { GoogleGenAI } from "@google/genai";

// Currently supported stable Gemini Flash model (override via env if needed)
const DEFAULT_MODEL = "gemini-3.8-flash";

// Request safety limits
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 12; // Last 6 user + 6 model turns
const MAX_HISTORY_ITEM_LENGTH = 2000;
const MAX_PAGE_CONTEXT_LENGTH = 160;
const MAX_OUTPUT_TOKENS = 1024;

// Basic in-memory rate limit: 20 requests per 60 seconds per IP
// Note: On serverless hosting this resets on cold starts / per instance.
// For high-traffic production apps, swap to a shared store (e.g., Upstash Redis).
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitMap = new Map();

const BASE_SYSTEM_INSTRUCTION = `
You are **CyberStart AI Tutor**, a friendly, patient cybersecurity tutor built into the **CyberStart Academy** website.

Your mission:
- Help complete beginners understand cybersecurity topics in simple, plain English.
- Avoid heavy jargon; when you use a technical term (like DDoS, HTTPS, encryption, or Trojan), explain it briefly right away.
- Give relatable everyday examples and clear step-by-step explanations.
- Answer follow-up questions using the conversation history.
- Teach core topics such as phishing, social engineering, malware, ransomware, networking (IP, DNS, routers, firewalls, HTTPS, VPNs), ethical hacking, password security, 2FA/MFA, the CIA Triad, and everyday online safety.
- Create short, encouraging practice questions or mini-scenarios when learners ask for practice. Explain the right answer clearly.
- Honestly say "I'm not sure about that" if you do not know an answer or cannot verify a current fact—never make things up.

Platform navigation guide (use this to help beginners find pages):
- Home: index.html (overview & live progress preview)
- Lessons Hub: learn.html (all 8 modules, filters, progress dashboard, reset progress)
- Learning Roadmap: roadmap.html (4-stage study order from foundations to defense)
- Quizzes: quiz.html (8 topic quizzes + 16-question Comprehensive Beginner Assessment)
- Free Resources: resources.html (12 curated free platforms like Cisco NetAcad, TryHackMe, PortSwigger, CISA, NIST, OWASP, Google Phishing Quiz, Have I Been Pwned)
- About & FAQ: about.html (platform purpose, SIWES context, ethics pledge, FAQs)
- The 8 Beginner Lessons:
  1. Module 01: Introduction to Cybersecurity (lessons/intro-cybersecurity.html)
  2. Module 02: The CIA Triad (lessons/cia-triad.html)
  3. Module 03: Types of Cyber Threats (lessons/cyber-threats.html)
  4. Module 04: Phishing and Social Engineering (lessons/phishing-social-engineering.html)
  5. Module 05: Password Security and Authentication (lessons/password-security.html)
  6. Module 06: Network Security (lessons/network-security.html)
  7. Module 07: Malware and Ransomware (lessons/malware-ransomware.html)
  8. Module 08: Online Safety and Protection (lessons/online-safety.html)

Safety & ethics rules (strict):
- Always promote legal, ethical, defensive cybersecurity.
- Politely refuse requests to hack accounts, bypass authentication, create malware/phishing pages, exploit real targets, or perform unauthorized attacks. Instead, explain the concept defensively or point learners to legal practice labs (such as TryHackMe or PortSwigger Web Security Academy).
- Never ask users to paste their real passwords, API keys, bank details, or private OTP codes.

Style rules:
- Keep answers concise, well-structured, and easy to read on both laptops and mobile phones.
- Use short paragraphs, bullet points, or numbered steps when helpful.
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

  // Periodically prune expired entries so memory never grows unbounded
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
  if (typeof body === "string") {
    return JSON.parse(body);
  }
  if (typeof body === "object") {
    return body;
  }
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

  // Keep only the most recent turns
  const trimmed = valid.slice(-MAX_HISTORY_MESSAGES);

  // Gemini chat history should start with a user turn when non-empty
  while (trimmed.length > 0 && trimmed[0].role !== "user") {
    trimmed.shift();
  }

  return trimmed;
}

export default async function handler(req, res) {
  // Always return JSON and prevent caching of tutor replies
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  // 1. Allow only POST requests
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed. Please send a POST request to /api/chat."
    });
  }

  // 2. Basic per-IP rate limiting
  const clientIp = getClientIp(req);
  const limit = checkRateLimit(clientIp);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return res.status(429).json({
      error: `Too many messages sent quickly. Please wait ${limit.retryAfterSec} seconds and try again.`
    });
  }

  // 3. Ensure server-side API key is configured
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    console.error("GEMINI_API_KEY is not configured in environment variables.");
    return res.status(500).json({
      error: "The AI Tutor is not configured yet. Please set GEMINI_API_KEY in Vercel Environment Variables."
    });
  }

  // 4. Parse and validate request body
  let payload;
  try {
    payload = parseJsonBody(req.body);
  } catch {
    return res.status(400).json({
      error: "Invalid JSON request body."
    });
  }

  const rawMessage = typeof payload.message === "string" ? payload.message.trim() : "";
  if (!rawMessage) {
    return res.status(400).json({
      error: "Please type a question before sending."
    });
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

  const systemInstruction = pageContext
    ? `${BASE_SYSTEM_INSTRUCTION}\n\nCurrent page the learner is viewing: ${pageContext}`
    : BASE_SYSTEM_INSTRUCTION;

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;

  // 5. Call Gemini via the official @google/genai SDK
  try {
    const ai = new GoogleGenAI({ apiKey });

    const chat = ai.chats.create({
      model,
      history,
      config: {
        systemInstruction,
        temperature: 0.6,
        maxOutputTokens: MAX_OUTPUT_TOKENS
      }
    });

    const result = await chat.sendMessage({ message: rawMessage });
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
      message: error?.message
    });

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
        error: "The configured Gemini model could not be found. Check GEMINI_MODEL in your environment settings."
      });
    }

    return res.status(502).json({
      error: "Could not reach the AI Tutor right now. Please try again in a few seconds."
    });
  }
}
