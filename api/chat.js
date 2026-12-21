/* =====================================================================
   CyberStart Academy — Secure AI Tutor API Endpoint (api/chat.js)
   ---------------------------------------------------------------------
   Vercel Serverless Function mapped to POST /api/chat.

   Root-cause optimizations for HTTP 504 timeouts:
   - Defaults to `gemini-3.5-flash-lite` (active low-latency Flash-Lite
     model optimized for fast beginner Q&A, minimal thinking overhead).
   - Uses stateless `ai.models.generateContent` directly instead of
     creating a `chats` wrapper on every serverless request.
   - Reuses the GoogleGenAI client across warm invocations and sets
     `httpOptions.timeout` so stalled upstream calls cancel cleanly.
   - Tightens system prompt, history (last 6 turns), excerpt (900 chars),
     and output tokens (550) to minimize generation time.
   - Emits safe structured server logs (requestId, durationMs, model,
     status, provider error code) — NEVER API keys or secrets.
   ===================================================================== */

import { GoogleGenAI } from "@google/genai";

// Active ultra-fast Flash-Lite model (override optionally via GEMINI_MODEL)
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

// Request safety & latency limits
const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_MESSAGES = 6; // Last 3 user + 3 model turns
const MAX_HISTORY_ITEM_LENGTH = 700;
const MAX_PAGE_CONTEXT_LENGTH = 140;
const MAX_LESSON_EXCERPT_LENGTH = 900;
const MAX_OUTPUT_TOKENS = 550;
const PROVIDER_TIMEOUT_MS = 20 * 1000; // Abort upstream Gemini call at 20s

// Basic in-memory rate limit: 20 requests per 60 seconds per IP
// Note: Resets on cold starts / per instance.
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitMap = new Map();

// Cached SDK client so warm serverless instances avoid re-initialization
let cachedClient = null;
let cachedKeyMarker = null;

function getAiClient(apiKey) {
  // Compare length + edge chars? No—compare directly in memory only (never logged)
  if (cachedClient && cachedKeyMarker === apiKey) {
    return cachedClient;
  }
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: PROVIDER_TIMEOUT_MS }
  });
  cachedKeyMarker = apiKey;
  return cachedClient;
}

const BASE_SYSTEM_INSTRUCTION = `
You are CyberStart AI Tutor, a friendly, direct cybersecurity tutor on CyberStart Academy.

Rules:
- Answer the learner's actual question directly in simple, plain English. Never deflect to suggested prompts.
- Define technical terms briefly, use step-by-step explanations and everyday examples, and handle follow-up questions using chat history.
- If a learner asks about "this lesson" or says they don't understand it, re-explain the current page excerpt below more simply with a fresh example.
- When asked for practice questions, give 1-3 short beginner questions and invite the learner to reply before revealing answers (unless they ask for answers now).
- Help with cybersecurity topics beyond the 8 lessons and with navigating CyberStart Academy.
- If unsure or you don't know a fact, say "I'm not sure about that" honestly.
- Keep replies concise and easy to read on phones.
- Ethics (strict): promote legal, defensive cybersecurity only. Refuse requests to hack, bypass auth, or build malware/phishing; suggest legal labs like TryHackMe or PortSwigger instead. Never ask for real passwords, OTPs, bank details, or API keys.

Site map:
- index.html (Home), learn.html (8 lessons + progress), roadmap.html (4-stage path), quiz.html (8 topic quizzes + 16-Q final exam), resources.html (12 free sites), about.html (SIWES info & FAQ).
- Modules: 01 intro-cybersecurity, 02 cia-triad, 03 cyber-threats, 04 phishing-social-engineering, 05 password-security, 06 network-security, 07 malware-ransomware, 08 online-safety (all under lessons/).
`.trim();

function makeRequestId() {
  return `cs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Safe structured diagnostic logger — NEVER logs keys, tokens, headers, or user secrets
function logEvent(level, data) {
  const line = JSON.stringify({
    service: "cyberstart-api-chat",
    ts: new Date().toISOString(),
    ...data
  });
  if (level === "error") {
    console.error(line);
  } else {
    console.info(line);
  }
}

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
  while (trimmed.length > 0 && trimmed[0].role !== "user") {
    trimmed.shift();
  }

  return trimmed;
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("Upstream Gemini request timed out");
      err.code = "TIMEOUT";
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function buildConfig(model, systemInstruction) {
  const config = {
    systemInstruction,
    temperature: 0.55,
    maxOutputTokens: MAX_OUTPUT_TOKENS
  };

  // Only set explicit low thinking on heavier 3.8-flash; Flash-Lite already defaults to fast minimal thinking
  if (model === "gemini-3.8-flash") {
    config.thinkingConfig = { thinkingLevel: "low" };
  }

  return config;
}

function extractSafeErrorInfo(error) {
  const status = Number(error?.status || error?.statusCode) || 0;
  const code = String(error?.code || error?.error?.status || "").slice(0, 64);
  const rawMsg = String(error?.message || "");

  // Scrub anything resembling an API key before logging
  const safeMessage = rawMsg
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]")
    .replace(/key=[^&\s]+/gi, "key=[REDACTED]")
    .slice(0, 240);

  return {
    name: String(error?.name || "Error").slice(0, 64),
    status,
    code,
    message: safeMessage
  };
}

export default async function handler(req, res) {
  const requestId = makeRequestId();
  const startedAt = Date.now();

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Request-Id", requestId);

  // 1. Allow POST only
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      code: "METHOD_NOT_ALLOWED",
      error: "Method not allowed. Please send a POST request to /api/chat."
    });
  }

  // 2. Basic per-IP rate limiting
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    logEvent("info", { requestId, outcome: "rate_limited", durationMs: Date.now() - startedAt });
    return res.status(429).json({
      code: "RATE_LIMITED",
      error: `Too many messages sent quickly. Please wait ${limit.retryAfterSec} seconds and try again.`
    });
  }

  // 3. Verify server-side API key (never logged)
  const apiKey = typeof process.env.GEMINI_API_KEY === "string" ? process.env.GEMINI_API_KEY.trim() : "";
  if (!apiKey) {
    logEvent("error", { requestId, outcome: "config_missing", reason: "GEMINI_API_KEY_UNSET", durationMs: Date.now() - startedAt });
    return res.status(500).json({
      code: "CONFIG_MISSING",
      error: "The AI Tutor is not configured yet. Please add GEMINI_API_KEY in Vercel Environment Variables and redeploy."
    });
  }

  // 4. Parse & validate request body
  let payload;
  try {
    payload = parseJsonBody(req.body);
  } catch {
    return res.status(400).json({
      code: "INVALID_JSON",
      error: "Invalid JSON request body."
    });
  }

  const rawMessage = typeof payload.message === "string" ? payload.message.trim() : "";
  if (!rawMessage) {
    return res.status(400).json({
      code: "EMPTY_MESSAGE",
      error: "Please type a question before sending."
    });
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      code: "MESSAGE_TOO_LONG",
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
    systemInstruction += `\n\nCurrent page: ${pageContext}`;
  }
  if (lessonExcerpt) {
    systemInstruction += `\nLesson excerpt:\n"""${lessonExcerpt}"""`;
  }

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const contents = [...history, { role: "user", parts: [{ text: rawMessage }] }];

  // 5. Call Gemini via stateless generateContent (fewer round-trips & lower overhead)
  try {
    const ai = getAiClient(apiKey);
    const result = await withTimeout(
      ai.models.generateContent({
        model,
        contents,
        config: buildConfig(model, systemInstruction)
      }),
      PROVIDER_TIMEOUT_MS
    );

    const durationMs = Date.now() - startedAt;
    const reply = typeof result?.text === "string" ? result.text.trim() : "";
    const finishReason = result?.candidates?.[0]?.finishReason || "UNKNOWN";

    if (!reply) {
      logEvent("error", {
        requestId,
        model,
        outcome: "empty_reply",
        finishReason,
        durationMs,
        historyCount: history.length,
        messageChars: rawMessage.length,
        excerptChars: lessonExcerpt.length
      });
      return res.status(502).json({
        code: "EMPTY_REPLY",
        error: "The AI Tutor returned an empty response. Please try rephrasing your question."
      });
    }

    logEvent("info", {
      requestId,
      model,
      outcome: "ok",
      finishReason,
      durationMs,
      historyCount: history.length,
      messageChars: rawMessage.length,
      excerptChars: lessonExcerpt.length,
      replyChars: reply.length
    });

    return res.status(200).json({ reply });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const info = extractSafeErrorInfo(error);
    const lower = `${info.code} ${info.message}`.toLowerCase();

    logEvent("error", {
      requestId,
      model,
      outcome: "error",
      durationMs,
      historyCount: history.length,
      messageChars: rawMessage.length,
      excerptChars: lessonExcerpt.length,
      errorName: info.name,
      providerStatus: info.status,
      providerCode: info.code,
      providerMessage: info.message
    });

    if (
      info.code === "TIMEOUT" ||
      info.name === "AbortError" ||
      info.status === 504 ||
      lower.includes("deadline") ||
      lower.includes("timed out")
    ) {
      return res.status(504).json({
        code: "TIMEOUT",
        error: `The AI model timed out after ${Math.round(durationMs / 1000)}s. Please retry, or set GEMINI_MODEL to gemini-3.5-flash-lite in Vercel for faster replies.`
      });
    }

    if (info.status === 429 || lower.includes("quota") || lower.includes("resource_exhausted") || lower.includes("rate limit")) {
      return res.status(429).json({
        code: "QUOTA_EXCEEDED",
        error: "The Gemini API quota or rate limit was reached. Please wait a moment and try again, or check your Google AI Studio quota."
      });
    }

    if (info.status === 401 || info.status === 403 || lower.includes("api_key_invalid") || lower.includes("api key") || lower.includes("permission")) {
      return res.status(500).json({
        code: "AUTH_ERROR",
        error: "Authentication with Gemini failed. Please double-check GEMINI_API_KEY in Vercel Environment Variables and redeploy."
      });
    }

    if (info.status === 404 || lower.includes("not found") || lower.includes("model_not_found") || lower.includes("is not supported")) {
      return res.status(500).json({
        code: "MODEL_NOT_FOUND",
        error: `The configured Gemini model (${model}) is not available for this API key. Check GEMINI_MODEL in Vercel Environment Variables.`
      });
    }

    if (info.status === 400) {
      return res.status(400).json({
        code: "BAD_REQUEST",
        error: "The AI request was rejected by Gemini (bad parameter or unsupported option). Check Vercel Function Logs with Request ID: " + requestId
      });
    }

    return res.status(502).json({
      code: "PROVIDER_ERROR",
      error: `Could not get a response from Gemini right now. Please try again shortly. (Ref: ${requestId})`
    });
  }
}
