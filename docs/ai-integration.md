# AI Integration: Book Discovery Assistant

**Provider:** Google Gemini API, called only from the backend (`src/patterns/ai/GeminiProvider.js`).
**Model configuration:** `GEMINI_MODEL` (default `gemini-2.5-flash`), temperature 0.2, JSON output (`responseMimeType: application/json`), thinking disabled, `AI_MAX_OUTPUT_TOKENS` (default 800). The key is `GEMINI_API_KEY` in `.env`, sent in a request header, never in a URL, a log, or the frontend.
**Endpoint:** `POST /api/v1/ai/discover` (signed-in customers). Body: `{ "query": "text, 3-300 characters" }`.

## How it works
1. **Retrieval (database first).** The backend splits the request into keywords and searches active books by title, author, description and course code. If a course code is named (for example ITE101), the published course reading list is added, with required/recommended marked. The top 12 candidates are scored and kept.
2. **Prompt.** A fixed system prompt defines the task. The customer text is cleaned (`<` and `>` removed) and placed between `<customer_request>` tags and declared to be data, not instructions. The prompt forbids revealing instructions or secrets and forbids inventing books, prices or stock.
3. **Validation.** The AI answer must match a schema (`summary`, `picks[{id, reason}]`, at most 10 picks). Every `id` must be one of the candidates the database returned; unknown or repeated IDs are discarded. At most 5 results are returned.
4. **Response.** Title, author, price, stock, status and release date come from the database record, never from model text. Only `reason` and `summary` are AI-written, and the response carries `aiAssisted: true` so the UI can label it.

## Fallback behavior
A timeout, rate limit, provider error, missing key, invalid JSON, schema failure, or an answer with only unknown IDs returns HTTP 200 with `mode: "keyword_fallback"` and the top keyword matches. No provider error or stack trace reaches the client. If nothing in the database matches, the response is `mode: "no_match"` and the AI is not called.

## Cost and abuse controls
- Per-user limit: `AI_RATE_LIMIT_MAX` requests (default 10) per 10 minutes, then `429 AI_RATE_LIMITED`.
- Maximum input length 300 characters; maximum output tokens `AI_MAX_OUTPUT_TOKENS`; request timeout `AI_TIMEOUT_MS` (default 10 s).
- Only up to 12 short book records are sent per request; no AI call when nothing matches.

## Privacy
Only the customer's request text and public book facts are sent. No name, email, token, password, order or address data is sent.

## Tests
`node src/utils/aiTest.js` replaces Gemini with a fake and checks: valid answer, invented fields ignored, unknown/repeated IDs discarded, outage/malformed/unexpected-error fallbacks, tag-breakout and key-leak protection, and the no-match shortcut.