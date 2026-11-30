const AppError = require("../../utils/AppError");

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// Log the real reason on the server, send the client only a safe message
function unavailable(reason) {
  console.error("[ai] provider problem:", reason);
  return new AppError(503, "AI_UNAVAILABLE", "The AI assistant is not available right now");
}

// Sends a prompt to Gemini and returns the answer parsed as JSON.
// Every failure (no key, timeout, rate limit, bad answer) becomes AI_UNAVAILABLE.
async function generateJson({ systemPrompt, userPrompt }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw unavailable("GEMINI_API_KEY is not set");

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const timeoutMs = parseInt(process.env.AI_TIMEOUT_MS) || 10000;
  const maxTokens = parseInt(process.env.AI_MAX_OUTPUT_TOKENS) || 800;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${API_BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      
      }),
      signal: controller.signal,
    });
  } catch (err) {
    throw unavailable(err.name === "AbortError" ? `timeout after ${timeoutMs}ms` : err.message);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw unavailable(`HTTP ${response.status} ${detail.slice(0, 200)}`);
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw unavailable("provider response was not JSON");
  }

  const parts = body && body.candidates && body.candidates[0] && body.candidates[0].content
    ? body.candidates[0].content.parts
    : null;
  const text = parts ? parts.map((p) => p.text || "").join("") : "";
  if (!text) throw unavailable("empty answer");

  try {
    return JSON.parse(text);
  } catch {
    throw unavailable("answer was not valid JSON");
  }
}

module.exports = { generateJson };