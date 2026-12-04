import { useState } from "react";
import { Link } from "react-router-dom";
import useFetch from "../../hooks/useFetch.js";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";
import { categoriesApi } from "../../api/endpoints.js";
import SkeletonLoader from "../../components/SkeletonLoader.jsx";
import ErrorAlert from "../../components/ErrorAlert.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import BottomSheet from "../../components/BottomSheet.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import FormField from "../../components/FormField.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { fieldErrors, friendlyMessage, hasCode } from "../../utils/errors.js";
import { validateCategoryForm } from "../../utils/adminValidators.js";
import { idOf } from "../../utils/currency.js";

export default function AdminCategories() {
  useDocumentTitle("Categories · Admin");
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch((s) => categoriesApi.list(s), []);
  const [form, setForm] = useState(null); // { id?, name, description }
  const [errors, setErrors] = useState({});
  const [del, setDel] = useState(null); // { cat, blocked }
  const [busy, setBusy] = useState(false);

  const openNew = () => { setErrors({}); setForm({ name: "", description: "" }); };
  const openEdit = (c) => { setErrors({}); setForm({ id: idOf(c), name: c.name, description: c.description || "" }); };

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const v = validateCategoryForm(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    const body = { name: form.name.trim(), description: form.description.trim() };
    setBusy(true);
    try {
      if (form.id) await categoriesApi.update(form.id, body); else await categoriesApi.create(body);
      toast(form.id ? "Category updated" : "Category created", "success");
      setForm(null);
      reload();
    } catch (err) {
      const fe = fieldErrors(err);
      if (hasCode(err, "DUPLICATE")) fe.name = "A category with this name already exists";
      setErrors(fe);
      toast(friendlyMessage(err), "error");
    } finally { setBusy(false); }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await categoriesApi.remove(idOf(del.cat));
      toast(`Deleted "${del.cat.name}"`, "success");
      setDel(null);
      reload();
    } catch (err) {
      if (hasCode(err, "CATEGORY_IN_USE")) setDel((d) => ({ ...d, blocked: err }));
      else { toast(friendlyMessage(err), "error"); setDel(null); }
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="admin-toolbar">
        <p className="list-count grow" role="status">{data ? `${data.length} categor${data.length === 1 ? "y" : "ies"}` : ""}</p>
        <button type="button" className="btn btn-primary" onClick={openNew}>+ New category</button>
      </div>
      {loading && <SkeletonLoader variant="list" count={3} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data && data.length === 0 && (
        <EmptyState icon="🏷️" title="No categories yet" text="Books need a category. Create your first one." />
      )}
      <ul className="stack list-reset">
        {!loading && (data || []).map((c) => (
          <li key={idOf(c)} className="card admin-simple">
            <strong>{c.name}</strong>
            {c.description ? <small className="muted">{c.description}</small> : <small className="muted">No description</small>}
            <div className="admin-actions">
              <button type="button" className="btn btn-small btn-outline" onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`}>Edit</button>
              <Link to={`/admin/books?category=${idOf(c)}`} className="btn btn-small btn-outline" aria-label={`View books in ${c.name}`}>View books</Link>
              <button type="button" className="btn btn-small btn-danger" onClick={() => setDel({ cat: c, blocked: null })} aria-label={`Delete ${c.name}`}>Delete</button>
            </div>
          </li>
        ))}
      </ul>

      <BottomSheet open={Boolean(form)} title={form?.id ? "Edit category" : "New category"} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="stack" noValidate>
            <FormField label="Name" value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
            <FormField label="Description (optional)" as="textarea" rows={3} maxLength={300} value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} error={errors.description} />
            <small className="char-count">{form.description.length}/300</small>
            <div className="sheet-actions">
              <button type="button" className="btn btn-outline" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : form.id ? "Save changes" : "Create category"}</button>
            </div>
          </form>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(del)}
        title={del?.blocked ? "Can't delete this category" : "Delete this category?"}
        tone="danger" confirmLabel="Delete" busy={busy}
        hideConfirm={Boolean(del?.blocked)} cancelLabel={del?.blocked ? "Close" : "Cancel"}
        onConfirm={doDelete} onCancel={() => setDel(null)}
        message={del && (del.blocked
          ? <p>{friendlyMessage(del.blocked)}</p>
          : <p><strong>{del.cat.name}</strong> will be removed. Categories that still have books can't be deleted.</p>)}
      >
        {del?.blocked && <Link to={`/admin/books?category=${idOf(del.cat)}`} className="btn btn-primary" onClick={() => setDel(null)}>View its books</Link>}
      </ConfirmDialog>
    </>
  );
}
