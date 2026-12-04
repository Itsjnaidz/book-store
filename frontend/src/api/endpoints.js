import { request } from "./client.js";

export const authApi = {
  register: (body) => request("/auth/register", { method: "POST", body, auth: false }),
  login: (body) => request("/auth/login", { method: "POST", body, auth: false }),
  me: (signal) => request("/auth/me", { signal }),
};

export const booksApi = {
  list: (query, signal) => request("/products", { query, signal, auth: false }),
  get: (id, signal) => request(`/products/${id}`, { signal, auth: false }),
  preorders: (signal) => request("/products/preorders", { signal, auth: false }),
  // admin
  adminList: (query, signal) => request("/products/admin/list", { query, signal }),
  create: (body) => request("/products", { method: "POST", body }),
  update: (id, body) => request(`/products/${id}`, { method: "PATCH", body }),
  adjustStock: (id, body) => request(`/products/${id}/stock`, { method: "PATCH", body }),
  remove: (id) => request(`/products/${id}`, { method: "DELETE" }),
};

export const categoriesApi = {
  list: (signal) => request("/categories", { signal, auth: false }),
  // admin
  create: (body) => request("/categories", { method: "POST", body }),
  update: (id, body) => request(`/categories/${id}`, { method: "PATCH", body }),
  remove: (id) => request(`/categories/${id}`, { method: "DELETE" }),
};

export const cartApi = {
  get: (signal) => request("/cart", { signal }),
  add: (bookId, quantity = 1) => request("/cart/items", { method: "POST", body: { bookId, quantity } }),
  update: (bookId, quantity) => request(`/cart/items/${bookId}`, { method: "PATCH", body: { quantity } }),
  remove: (bookId) => request(`/cart/items/${bookId}`, { method: "DELETE" }),
  clear: () => request("/cart", { method: "DELETE" }),
};

export const couponsApi = {
  validate: (code) => request("/coupons/validate", { method: "POST", body: { code } }),
  list: (signal) => request("/coupons", { signal }),
  create: (body) => request("/coupons", { method: "POST", body }),
  update: (id, body) => request(`/coupons/${id}`, { method: "PATCH", body }),
  remove: (id) => request(`/coupons/${id}`, { method: "DELETE" }),
};

export const ordersApi = {
  checkout: (body, idempotencyKey) =>
    request("/orders", { method: "POST", body, headers: { "Idempotency-Key": idempotencyKey } }),
  pay: (id) => request(`/orders/${id}/pay`, { method: "POST" }),
  paymentStatus: (id, signal) => request(`/orders/${id}/payment-status`, { signal }),
  list: (query, signal) => request("/orders", { query, signal }),
  get: (id, signal) => request(`/orders/${id}`, { signal }),
  cancel: (id) => request(`/orders/${id}/cancel`, { method: "POST" }),
  // admin
  adminList: (query, signal) => request("/orders/admin/list", { query, signal }),
  adminGet: (id, signal) => request(`/orders/admin/${id}`, { signal }),
  adminSetStatus: (id, body) => request(`/orders/${id}/status`, { method: "PATCH", body }),
  adminReconcile: (id) => request(`/orders/admin/${id}/reconcile`, { method: "POST" }),
  adminSweep: () => request("/orders/admin/sweep", { method: "POST" }),
};

export const aiApi = {
  discover: (query, signal) => request("/ai/discover", { method: "POST", body: { query }, signal }),
};

export const courseListsApi = {
  list: (signal) => request("/course-lists", { signal, auth: false }),
  get: (idOrCode, signal) => request(`/course-lists/${idOrCode}`, { signal, auth: false }),
  addToCart: (id, includeRecommended) =>
    request(`/course-lists/${id}/add-to-cart`, { method: "POST", body: { includeRecommended } }),
};

export const adminApi = {
  dashboard: (query, signal) => request("/admin/dashboard", { query, signal }),
  stockLogs: (query, signal) => request("/admin/stock-logs", { query, signal }),
};
