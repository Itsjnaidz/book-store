import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useFetch from "../../hooks/useFetch.js";
import useDebounce from "../../hooks/useDebounce.js";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";
import { booksApi, categoriesApi } from "../../api/endpoints.js";
import SkeletonLoader from "../../components/SkeletonLoader.jsx";
import ErrorAlert from "../../components/ErrorAlert.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import BottomSheet from "../../components/BottomSheet.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import BookCover from "../../components/BookCover.jsx";
import FormField from "../../components/FormField.jsx";
import Pagination from "../../components/Pagination.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { fieldErrors, friendlyMessage, hasCode } from "../../utils/errors.js";
import { centavosToPesos, pesosToCentavos, tomorrow, validateBookForm, validateStockForm } from "../../utils/adminValidators.js";
import { formatMoney, idOf } from "../../utils/currency.js";

const blank = { title: "", author: "", isbn: "", description: "", price: "", stock: "0", category: "", imageUrl: "", courseCode: "", isActive: true, isPreOrder: false, releaseDate: "" };
const REASONS = ["Restock delivery", "Inventory count", "Damaged or lost", "Correction"];

export default function AdminBooks() {
  useDocumentTitle("Books · Admin");
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [text, setText] = useState(params.get("search") || "");
  const [category, setCategory] = useState(params.get("category") || "");
  const search = useDebounce(text.trim(), 350);
  useEffect(() => { setPage(1); }, [search, category]);

  const { data, meta, loading, error, reload } = useFetch(
    (s) => booksApi.adminList({ page, limit: 10, search, category }, s), [page, search, category]
  );
  const cats = useFetch((s) => categoriesApi.list(s), []);

  const [form, setForm] = useState(null); // null = closed; { id?, orig?, ...fields }
  const [errors, setErrors] = useState({});
  const [stock, setStock] = useState(null); // { book, newStock, reason }
  const [stockErrors, setStockErrors] = useState({});
  const [del, setDel] = useState(null); // { book, blocked }
  const [busy, setBusy] = useState(false);

  const openNew = () => { setErrors({}); setForm({ ...blank }); };
  const openEdit = (b) => {
    setErrors({});
    const releaseDate = b.releaseDate ? b.releaseDate.slice(0, 10) : "";
    setForm({
      id: idOf(b), title: b.title, author: b.author, isbn: b.isbn || "", description: b.description || "",
      price: centavosToPesos(b.price), stock: String(b.stock), category: idOf(b.category) || "", imageUrl: b.imageUrl || "",
      courseCode: b.courseCode || "", isActive: b.isActive, isPreOrder: Boolean(b.isPreOrder), releaseDate,
      orig: { isPreOrder: Boolean(b.isPreOrder), releaseDate },
    });
  };

  // Deep link from the dashboard: /admin/books?new=1 opens the "New book" form.
  useEffect(() => {
    if (params.get("new") === "1") {
      openNew();
      setParams((p) => { const n = new URLSearchParams(p); n.delete("new"); return n; }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const isNew = !form.id;
    const preChanged = isNew || form.isPreOrder !== form.orig.isPreOrder || form.releaseDate !== form.orig.releaseDate;
    const v = validateBookForm(form, { isNew, checkPreOrder: preChanged });
    setErrors(v);
    if (Object.keys(v).length) return;

    const body = {
      title: form.title.trim(), author: form.author.trim(), category: form.category,
      price: pesosToCentavos(form.price), isActive: form.isActive,
    };
    const optional = {
      isbn: form.isbn.trim(), description: form.description.trim(),
      imageUrl: form.imageUrl.trim(), courseCode: form.courseCode.trim(),
    };
    // New book: leave empty optionals out. Edit: send them so an admin can CLEAR a field.
    for (const [k, val] of Object.entries(optional)) if (!isNew || val) body[k] = val;
    if (preChanged) {
      body.isPreOrder = form.isPreOrder;
      if (form.isPreOrder) body.releaseDate = form.releaseDate;
    }
    if (isNew) body.stock = Number(form.stock) || 0; // stock of existing books changes via the audited stock form

    setBusy(true);
    try {
      if (isNew) await booksApi.create(body); else await booksApi.update(form.id, body);
      toast(isNew ? "Book created" : "Book updated", "success");
      setForm(null);
      if (isNew) setPage(1);
      reload();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast(friendlyMessage(err), "error");
    } finally { setBusy(false); }
  };

  const saveStock = async (e) => {
    e.preventDefault();
    if (busy) return;
    const v = validateStockForm(stock, stock.book.stock);
    setStockErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await booksApi.adjustStock(idOf(stock.book), { newStock: Number(stock.newStock), reason: stock.reason.trim() });
      toast("Stock updated and logged", "success");
      setStock(null);
      reload();
    } catch (err) {
      setStockErrors(fieldErrors(err));
      toast(friendlyMessage(err), "error");
    } finally { setBusy(false); }
  };

  const setActive = async (b, active) => {
    try {
      await booksApi.update(idOf(b), { isActive: active });
      toast(active ? `"${b.title}" is now visible in the store` : `"${b.title}" is hidden from the store`, "success");
      reload();
      return true;
    } catch (err) { toast(friendlyMessage(err), "error"); return false; }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await booksApi.remove(idOf(del.book));
      toast(`Deleted "${del.book.title}"`, "success");
      setDel(null);
      if (data && data.length === 1 && page > 1) setPage(page - 1); else reload();
    } catch (err) {
      if (hasCode(err, "BOOK_IN_ORDER", "BOOK_IN_COURSE_LIST")) setDel((d) => ({ ...d, blocked: err }));
      else { toast(friendlyMessage(err), "error"); setDel(null); }
    } finally { setBusy(false); }
  };

  const deactivateInstead = async () => {
    setBusy(true);
    const ok = await setActive(del.book, false);
    setBusy(false);
    if (ok) setDel(null);
  };

  const delta = stock ? Number(stock.newStock) - stock.book.stock : 0;
  const filtered = Boolean(search || category);

  return (
    <>
      <div className="admin-toolbar">
        <div className="field grow">
          <label htmlFor="ab-search" className="sr-only">Search books</label>
          <input id="ab-search" type="search" placeholder="Search title or author" value={text} maxLength={100} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ab-filter-cat" className="sr-only">Filter by category</label>
          <select id="ab-filter-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {(cats.data || []).map((c) => <option key={idOf(c)} value={idOf(c)}>{c.name}</option>)}
          </select>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>+ New book</button>
      </div>

      {meta && !loading && <p className="list-count" role="status">{meta.total} book{meta.total === 1 ? "" : "s"}{filtered ? " match" : ""}</p>}
      {loading && <SkeletonLoader variant="list" count={4} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data && data.length === 0 && (
        <EmptyState icon="📚" title={filtered ? "No books match" : "No books yet"}
          text={filtered ? "Try a different search or category." : "Add your first book to start selling."} />
      )}

      <ul className="stack list-reset">
        {!loading && (data || []).map((b) => {
          const out = b.stock <= 0;
          const low = !out && b.stock <= 5;
          return (
            <li key={idOf(b)} className={`card admin-row ${b.isActive ? "" : "is-off"}`}>
              <div className="thumb"><BookCover book={b} /></div>
              <div className="admin-main">
                <div className="summary-line"><span className="admin-title">{b.title}</span><span className="price">{formatMoney(b.price)}</span></div>
                <small className="muted">{b.author}{b.category?.name ? ` · ${b.category.name}` : ""}{b.courseCode ? ` · ${b.courseCode}` : ""}</small>
                <div className="admin-meta">
                  <span className={`badge ${out ? "badge-bad" : low ? "badge-warn" : "badge-good"}`}>{out ? "Out of stock" : `${b.stock} in stock`}</span>
                  {!b.isActive && <span className="badge badge-off">Hidden</span>}
                  {b.isPreOrder && <span className="badge badge-pre">Pre-order</span>}
                </div>
                <div className="admin-actions">
                  <button type="button" className="btn btn-small btn-outline" onClick={() => openEdit(b)} aria-label={`Edit ${b.title}`}>Edit</button>
                  <button type="button" className="btn btn-small btn-outline" onClick={() => { setStockErrors({}); setStock({ book: b, newStock: String(b.stock), reason: "" }); }} aria-label={`Adjust stock of ${b.title}`}>Stock</button>
                  <button type="button" className="btn btn-small btn-outline" onClick={() => setActive(b, !b.isActive)} aria-label={`${b.isActive ? "Deactivate" : "Activate"} ${b.title}`}>{b.isActive ? "Deactivate" : "Activate"}</button>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => setDel({ book: b, blocked: null })} aria-label={`Delete ${b.title}`}>Delete</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination meta={meta} onPage={setPage} />

      {/* Create / edit */}
      <BottomSheet open={Boolean(form)} title={form?.id ? "Edit book" : "New book"} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="stack" noValidate>
            <FormField label="Title" value={form.title} maxLength={200} onChange={set("title")} error={errors.title} />
            <FormField label="Author" value={form.author} maxLength={150} onChange={set("author")} error={errors.author} />
            <div className="row-2">
              <FormField label="Price (₱)" type="number" min="0" step="0.01" inputMode="decimal" value={form.price} onChange={set("price")} error={errors.price} />
              {!form.id
                ? <FormField label="Starting stock" type="number" min="0" step="1" inputMode="numeric" value={form.stock} onChange={set("stock")} error={errors.stock} />
                : (
                  <div className="field">
                    <label>Stock</label>
                    <div className="readonly-box">{form.stock} · change it with the <strong>Stock</strong> button so it is logged</div>
                  </div>
                )}
            </div>
            <div className={`field ${errors.category ? "has-error" : ""}`}>
              <label htmlFor="ab-cat">Category</label>
              <select id="ab-cat" value={form.category} onChange={set("category")} aria-invalid={Boolean(errors.category)}>
                <option value="">Select category</option>
                {(cats.data || []).map((c) => <option key={idOf(c)} value={idOf(c)}>{c.name}</option>)}
              </select>
              {cats.data && cats.data.length === 0 && <small className="muted">No categories yet. <Link to="/admin/categories">Create one first</Link>.</small>}
              {errors.category && <small className="field-error" role="alert">{errors.category}</small>}
            </div>
            <div className="row-2">
              <FormField label="Course code" value={form.courseCode} maxLength={20} onChange={set("courseCode")} error={errors.courseCode} hint="e.g. ITE101" />
              <FormField label="ISBN" value={form.isbn} maxLength={20} onChange={set("isbn")} error={errors.isbn} />
            </div>
            <FormField label="Image URL" type="url" inputMode="url" value={form.imageUrl} onChange={set("imageUrl")} error={errors.imageUrl} hint="Optional. A cover is generated if empty." />
            <div className="img-preview" aria-label="Cover preview">
              <div className="thumb"><BookCover key={form.imageUrl} book={{ title: form.title || "Preview", author: form.author, courseCode: form.courseCode, imageUrl: form.imageUrl.trim() }} /></div>
              <small className="muted">Cover preview</small>
            </div>
            <FormField label="Description" as="textarea" rows={3} maxLength={2000} value={form.description} onChange={set("description")} error={errors.description} />
            <small className="char-count">{form.description.length}/2000</small>
            <label className="check"><input type="checkbox" checked={form.isActive} onChange={set("isActive")} /> Active (visible in the store)</label>
            <label className="check"><input type="checkbox" checked={form.isPreOrder} onChange={set("isPreOrder")} /> Pre-order (not released yet)</label>
            {form.isPreOrder && <FormField label="Release date" type="date" min={tomorrow()} value={form.releaseDate} onChange={set("releaseDate")} error={errors.releaseDate} />}
            <div className="sheet-actions">
              <button type="button" className="btn btn-outline" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : form.id ? "Save changes" : "Create book"}</button>
            </div>
          </form>
        )}
      </BottomSheet>

      {/* Audited stock adjustment */}
      <BottomSheet open={Boolean(stock)} title="Adjust stock" onClose={() => setStock(null)}>
        {stock && (
          <form onSubmit={saveStock} className="stack" noValidate>
            <p><strong>{stock.book.title}</strong><br /><span className="muted">Currently {stock.book.stock} in stock</span></p>
            <FormField label="New stock level" type="number" min="0" step="1" inputMode="numeric" value={stock.newStock}
              onChange={(e) => setStock({ ...stock, newStock: e.target.value })} error={stockErrors.newStock} />
            {stock.newStock !== "" && Number.isInteger(Number(stock.newStock)) && delta !== 0 && (
              <p className="muted" role="status">
                Change: <span className={`delta ${delta > 0 ? "delta-up" : "delta-down"}`}>{delta > 0 ? "+" : ""}{delta}</span> ({stock.book.stock} → {Number(stock.newStock)})
              </p>
            )}
            <FormField label="Reason (saved in the stock log)" value={stock.reason} maxLength={200}
              onChange={(e) => setStock({ ...stock, reason: e.target.value })} error={stockErrors.reason} />
            <div className="quick-chips" role="group" aria-label="Common reasons">
              {REASONS.map((r) => <button key={r} type="button" className="chip" onClick={() => setStock({ ...stock, reason: r })}>{r}</button>)}
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn btn-outline" onClick={() => setStock(null)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Update stock"}</button>
            </div>
          </form>
        )}
      </BottomSheet>

      {/* Delete (with a safe fallback when the book is referenced elsewhere) */}
      <ConfirmDialog
        open={Boolean(del)}
        title={del?.blocked ? "Can't delete this book" : "Delete this book?"}
        tone="danger" confirmLabel="Delete permanently" busy={busy}
        hideConfirm={Boolean(del?.blocked)}
        onConfirm={doDelete} onCancel={() => setDel(null)}
        cancelLabel={del?.blocked ? "Close" : "Cancel"}
        message={del && (del.blocked
          ? <p>{friendlyMessage(del.blocked)}</p>
          : <p><strong>{del.book.title}</strong> will be removed permanently. This can't be undone. If you only want to hide it from the store, use Deactivate instead.</p>)}
      >
        {del?.blocked && del.book.isActive && (
          <button type="button" className="btn btn-primary" onClick={deactivateInstead} disabled={busy}>Deactivate instead</button>
        )}
      </ConfirmDialog>
    </>
  );
}
