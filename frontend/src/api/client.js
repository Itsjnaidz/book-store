// Abstracted API client: the ONLY place that talks to the Express backend.
// Handles the success/error envelopes, bearer token and global 401 handling.
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1").replace(/\/+$/, "");
const TOKEN_KEY = "bookstore_token";

export class ApiError extends Error {
  constructor({ status, code, message, details, requestId }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export const tokenStore = {
  get() {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set(t) {
    try { localStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
  },
};

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export async function request(path, { method = "GET", body, headers = {}, signal, auth = true, query } = {}) {
  const url = new URL(BASE_URL + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    });
  }
  const h = { Accept: "application/json", ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  const token = tokenStore.get();
  if (auth && token) h.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url.toString(), {
      method,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Network error" });
  }

  if (res.status === 204) return { data: null, meta: null };

  let json = null;
  try { json = await res.json(); } catch { /* non-JSON response */ }

  if (!res.ok || !json || json.success === false) {
    const e = (json && json.error) || {};
    const err = new ApiError({
      status: res.status,
      code: e.code || `HTTP_${res.status}`,
      message: e.message || res.statusText || "Request failed",
      details: e.details,
      requestId: json && json.requestId,
    });
    // 401 on a protected call = expired/invalid session (login failures are handled by the form)
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw err;
  }
  return { data: json.data, meta: json.meta || null };
}
