import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { aiApi } from "../api/endpoints.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import useAddToCart from "../hooks/useAddToCart.js";
import EmptyState from "../components/EmptyState.jsx";
import { SparkIcon } from "../components/Icons.jsx";
import { formatMoney, formatDate } from "../utils/currency.js";
import smallTalk from "../utils/smallTalk.js";

const MAX = 300;
const SUGGESTIONS = ["Required books for ITE101", "Cheap math textbook", "Books about JavaScript", "Upcoming pre-orders"];
const STATUS = { available: "In stock", pre_order: "Pre-order", out_of_stock: "Out of stock", unavailable: "Unavailable" };
const GREETING = { id: "hello", role: "ai", text: "Hi! Tell me what you need: a course code, a topic, or a budget. I'll find matching books from our store.", typing: false };

// Reveals text a few characters at a time, like a live reply. Plain text only (never HTML).
function TypeText({ text, onDone }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setN(text.length); onDone(); return undefined; }
    const timer = setInterval(() => {
      setN((v) => {
        if (v + 2 >= text.length) { clearInterval(timer); return text.length; }
        return v + 2;
      });
    }, 22);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useEffect(() => { if (n >= text.length) onDone(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [n]);
  return <>{text.slice(0, n)}</>;
}

function BookResults({ result, add, addingId }) {
  return (
    <div className="chat-books">
      {result.results.map((r) => (
        <article key={r.id} className="card ai-card">
          <Link to={`/products/${r.id}`}><h3>{r.title}</h3></Link>
          <p className="muted">{r.author}{r.courseCode ? ` · ${r.courseCode}` : ""}</p>
          {r.reason && <p className="ai-reason">{r.reason}</p>}
          <div className="product-meta">
            <strong className="price-tag">{formatMoney(r.price)}</strong>
            <span className={`stock stock-${r.status === "available" ? "in" : r.status === "pre_order" ? "pre" : "out"}`}>
              {STATUS[r.status] || r.status}{r.status === "pre_order" && r.releaseDate ? ` · ${formatDate(r.releaseDate)}` : ""}
            </span>
          </div>
          {r.courseList && <span className="chip">{r.courseList === "required" ? "Required" : "Recommended"}</span>}
          <button type="button" className="btn btn-primary btn-block"
            disabled={r.status === "out_of_stock" || r.status === "unavailable" || addingId === r.id}
            onClick={() => add({ ...r, imageUrl: "" })}>
            {addingId === r.id ? "Adding…" : "Add to cart"}
          </button>
        </article>
      ))}
    </div>
  );
}

export default function AiAssistant() {
  const { isAuthenticated } = useAuth();
  const { online } = useNetwork();
  const navigate = useNavigate();
  const { add, addingId } = useAddToCart();
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [loading, setLoading] = useState(false);
  const controller = useRef(null);
  const endRef = useRef(null);

  const timer = useRef(null);
  useEffect(() => () => { controller.current?.abort(); clearTimeout(timer.current); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, loading]);

  const finishTyping = useCallback((id) => {
    setMessages((m) => m.map((x) => (x.id === id && x.typing ? { ...x, typing: false } : x)));
  }, []);

  const send = async (raw) => {
    const q = raw.trim();
    if (loading || !q) return;
    const chat = smallTalk(q); // greetings, thanks, bye...: answered locally, no backend call
    if (!chat && q.length < 3) return setFieldError("Please describe what you need (at least 3 characters).");
    setFieldError("");
    setInput("");
    setMessages((m) => [...m, { id: `u${Date.now()}`, role: "user", text: q }]);
    setLoading(true);
    if (chat) {
      timer.current = setTimeout(() => {
        setMessages((m) => [...m, { id: `a${Date.now()}`, role: "ai", text: chat, typing: true }]);
        setLoading(false);
      }, 600);
      return;
    }
    controller.current?.abort();
    controller.current = new AbortController();
    try {
      const { data } = await aiApi.discover(q, controller.current.signal);
      const text = data.summary || (data.results.length ? "Here is what I found." : "I couldn't find a matching book.");
      setMessages((m) => [...m, { id: `a${Date.now()}`, role: "ai", text, result: data, typing: true }]);
    } catch (error) {
      if (error.name === "AbortError") return;
      const down = error.status === 503 || error.code === "AI_UNAVAILABLE";
      setMessages((m) => [...m, {
        id: `e${Date.now()}`, role: "ai", typing: false, query: q, fallback: down,
        text: down ? "The AI assistant is unavailable right now. You can still search the catalog by keyword." : (error.message || "Something went wrong. Please try again."),
      }]);
    } finally { setLoading(false); }
  };

  const onSubmit = (e) => { e.preventDefault(); send(input); };

  if (!isAuthenticated) {
    return (
      <>
        <h1>AI book finder</h1>
        <EmptyState icon="🔐" title="Log in to chat with the assistant" text="The AI book finder is available to signed-in students." actionLabel="Log in" actionTo="/login" />
      </>
    );
  }

  return (
    <>
      <h1>AI book finder</h1>
      <div className="chat" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`msg msg-${m.role}`}>
            {m.role === "ai" && <span className="msg-avatar" aria-hidden="true"><SparkIcon width={18} height={18} /></span>}
            <div className="msg-body">
              <div className="bubble">
                {m.role === "ai" && m.result?.aiAssisted && <span className="badge badge-ai">AI-Assisted</span>}
                {m.role === "ai" && m.result?.mode === "keyword_fallback" && <span className="badge badge-pending_payment">Keyword matches</span>}
                <p>{m.typing ? <TypeText text={m.text} onDone={() => finishTyping(m.id)} /> : m.text}</p>
                {m.fallback && (
                  <button type="button" className="btn btn-outline btn-small" onClick={() => navigate(`/products?search=${encodeURIComponent(m.query)}`)}>
                    Search catalog instead
                  </button>
                )}
              </div>
              {m.result && !m.typing && m.result.results.length > 0 && <BookResults result={m.result} add={add} addingId={addingId} />}
              {m.result && !m.typing && m.result.aiAssisted && <small className="muted">AI suggestions can be wrong. Check the price and stock shown on each card.</small>}
            </div>
          </div>
        ))}
        {loading && (
          <div className="msg msg-ai">
            <span className="msg-avatar" aria-hidden="true"><SparkIcon width={18} height={18} /></span>
            <div className="bubble typing" role="status" aria-label="Assistant is thinking"><i /><i /><i /></div>
          </div>
        )}
        {messages.length === 1 && !loading && (
          <div className="chips suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="chip" disabled={!online} onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="chat-composer" onSubmit={onSubmit} noValidate>
        <div className="composer-field">
          <label htmlFor="chat-input" className="sr-only">Describe the book you need</label>
          <input id="chat-input" type="text" value={input} maxLength={MAX} autoComplete="off" disabled={!online}
            placeholder={online ? "Ask for a book, course or topic…" : "Offline: AI assistant unavailable"}
            onChange={(e) => setInput(e.target.value)} aria-invalid={Boolean(fieldError)} />
          {(fieldError || input.length > 240) && (
            <small className={fieldError ? "field-error" : "muted"} role={fieldError ? "alert" : undefined}>
              {fieldError || `${input.length}/${MAX}`}
            </small>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={!online || loading}
          title={!online ? "AI assistant needs an internet connection" : undefined}>Send</button>
      </form>
    </>
  );
}
