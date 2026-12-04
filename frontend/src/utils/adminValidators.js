// Client-side checks for the admin forms. They mirror the backend Zod schemas so admins get
// instant, field-level feedback; the server still has the final say and its errors are shown too.

const CODE = /^[A-Z0-9_-]+$/;
const isWhole = (n) => Number.isInteger(n);

export const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

// Peso string -> integer centavos (the API never takes decimals). Returns NaN for bad input.
export const pesosToCentavos = (v) => {
  const s = String(v ?? "").trim();
  if (s === "" || !/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
};

export const centavosToPesos = (c) => (Number(c || 0) / 100).toFixed(2).replace(/\.00$/, "");

export function validateBookForm(f, { isNew, checkPreOrder = true }) {
  const e = {};
  if (!f.title.trim()) e.title = "Title is required";
  else if (f.title.trim().length > 200) e.title = "Max 200 characters";
  if (!f.author.trim()) e.author = "Author is required";
  else if (f.author.trim().length > 150) e.author = "Max 150 characters";
  if (Number.isNaN(pesosToCentavos(f.price))) e.price = "Enter a price like 450 or 450.50";
  if (isNew) {
    const s = Number(f.stock);
    if (f.stock === "" || !isWhole(s) || s < 0) e.stock = "Whole number, 0 or more";
  }
  if (!f.category) e.category = "Choose a category";
  if (f.isbn.trim().length > 20) e.isbn = "Max 20 characters";
  if (f.courseCode.trim().length > 20) e.courseCode = "Max 20 characters";
  if (f.imageUrl.trim().length > 500) e.imageUrl = "Max 500 characters";
  else if (f.imageUrl.trim() && !/^(https?:\/\/|\/)/i.test(f.imageUrl.trim())) e.imageUrl = "Use a link starting with https:// (or /)";
  if (f.description.trim().length > 2000) e.description = "Max 2000 characters";
  if (f.isPreOrder && checkPreOrder) {
    if (!f.releaseDate) e.releaseDate = "Pick a release date for a pre-order";
    else if (new Date(`${f.releaseDate}T23:59:59`) <= new Date()) e.releaseDate = "Release date must be in the future";
  }
  return e;
}

export function validateStockForm(f, current) {
  const e = {};
  const n = Number(f.newStock);
  if (f.newStock === "" || !isWhole(n) || n < 0) e.newStock = "Whole number, 0 or more";
  else if (n === current) e.newStock = "That is the current stock";
  if (f.reason.trim().length < 3) e.reason = "Give a reason (at least 3 characters)";
  else if (f.reason.trim().length > 200) e.reason = "Max 200 characters";
  return e;
}

export function validateCategoryForm(f) {
  const e = {};
  const name = f.name.trim();
  if (name.length < 2) e.name = "Name is too short (min 2 characters)";
  else if (name.length > 80) e.name = "Max 80 characters";
  if (f.description.trim().length > 300) e.description = "Max 300 characters";
  return e;
}

export function validateCouponForm(f, { isNew }) {
  const e = {};
  if (isNew) {
    const code = f.code.trim().toUpperCase();
    if (code.length < 3) e.code = "Code is too short (min 3)";
    else if (code.length > 30) e.code = "Max 30 characters";
    else if (!CODE.test(code)) e.code = "Use letters, numbers, - or _ only";
  }
  if (f.type === "percentage") {
    const v = Number(f.value);
    if (f.value === "" || !isWhole(v) || v < 1) e.value = "Whole number from 1 to 100";
    else if (v > 100) e.value = "Percentage cannot exceed 100";
  } else {
    const c = pesosToCentavos(f.value);
    if (Number.isNaN(c) || c < 1) e.value = "Enter an amount like 50 or 50.50";
  }
  if (f.minSpend !== "" && Number.isNaN(pesosToCentavos(f.minSpend))) e.minSpend = "Enter an amount like 300 (or leave 0)";
  if (f.usageLimit !== "") {
    const u = Number(f.usageLimit);
    if (!isWhole(u) || u < 1) e.usageLimit = "Whole number, 1 or more (blank = unlimited)";
  }
  const p = Number(f.perCustomerLimit);
  if (f.perCustomerLimit === "" || !isWhole(p) || p < 1) e.perCustomerLimit = "Whole number, 1 or more";
  return e;
}
