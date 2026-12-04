import { useState } from "react";
import useFetch from "../../hooks/useFetch.js";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";
import { couponsApi } from "../../api/endpoints.js";
import SkeletonLoader from "../../components/SkeletonLoader.jsx";
import ErrorAlert from "../../components/ErrorAlert.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import BottomSheet from "../../components/BottomSheet.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import FormField from "../../components/FormField.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { fieldErrors, friendlyMessage, hasCode } from "../../utils/errors.js";
import { centavosToPesos, pesosToCentavos, tomorrow, validateCouponForm } from "../../utils/adminValidators.js";
import { formatDate, formatMoney, idOf } from "../../utils/currency.js";

const blank = { code: "", type: "percentage", value: "", minSpend: "0", expiresAt: "", usageLimit: "", perCustomerLimit: "1", hadExpiry: false };

export default function AdminCoupons() {
  useDocumentTitle("Coupons · Admin");
  const { toast } = useToast();
  const { data, loading, error, reload } = useFetch((s) => couponsApi.list(s), []);
  const [form, setForm] = useState(null); // { id?, ...fields }
  const [errors, setErrors] = useState({});
  const [del, setDel] = useState(null); // { coupon, blocked }
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const openNew = () => { setErrors({}); setForm({ ...blank }); };
  const openEdit = (c) => {
    setErrors({});
    setForm({
      id: idOf(c), code: c.code, type: c.type,
      value: c.type === "fixed" ? centavosToPesos(c.value) : String(c.value),
      minSpend: centavosToPesos(c.minSpend), expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : "",
      usageLimit: c.usageLimit ? String(c.usageLimit) : "", perCustomerLimit: String(c.perCustomerLimit || 1),
      hadExpiry: Boolean(c.expiresAt),
    });
  };

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const isNew = !form.id;
    const v = validateCouponForm(form, { isNew });
    setErrors(v);
    if (Object.keys(v).length) return;

    const body = {
      type: form.type,
      value: form.type === "fixed" ? pesosToCentavos(form.value) : Number(form.value),
      minSpend: form.minSpend === "" ? 0 : pesosToCentavos(form.minSpend),
      perCustomerLimit: Number(form.perCustomerLimit),
    };
    if (isNew) body.code = form.code.trim().toUpperCase(); // a coupon's code never changes once created (orders reference it)
    if (form.expiresAt) body.expiresAt = form.expiresAt; // the API can't clear an expiry; blank keeps the current one
    if (form.usageLimit) body.usageLimit = Number(form.usageLimit);
    else if (!isNew) body.usageLimit = null; // blank on edit = unlimited

    setBusy(true);
    try {
      if (isNew) await couponsApi.create(body); else await couponsApi.update(form.id, body);
      toast(isNew ? "Coupon created" : "Coupon updated", "success");
      setForm(null);
      reload();
    } catch (err) {
      const fe = fieldErrors(err);
      if (hasCode(err, "DUPLICATE")) fe.code = "That code already exists";
      setErrors(fe);
      toast(friendlyMessage(err), "error");
    } finally { setBusy(false); }
  };

  const setActive = async (c, active) => {
    try {
      await couponsApi.update(idOf(c), { isActive: active });
      toast(`${c.code} ${active ? "activated" : "deactivated"}`, "success");
      reload();
      return true;
    } catch (err) { toast(friendlyMessage(err), "error"); return false; }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await couponsApi.remove(idOf(del.coupon));
      toast(`Deleted ${del.coupon.code}`, "success");
      setDel(null);
      reload();
    } catch (err) {
      if (hasCode(err, "COUPON_IN_USE")) setDel((d) => ({ ...d, blocked: err }));
      else { toast(friendlyMessage(err), "error"); setDel(null); }
    } finally { setBusy(false); }
  };

  const deactivateInstead = async () => {
    setBusy(true);
    const ok = await setActive(del.coupon, false);
    setBusy(false);
    if (ok) setDel(null);
  };

  const now = new Date();

  return (
    <>
      <div className="admin-toolbar">
        <p className="list-count grow" role="status">{data ? `${data.length} coupon${data.length === 1 ? "" : "s"}` : ""}</p>
        <button type="button" className="btn btn-primary" onClick={openNew}>+ New coupon</button>
      </div>
      {loading && <SkeletonLoader variant="list" count={3} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data && data.length === 0 && (
        <EmptyState icon="🎟️" title="No coupons yet" text="Create a discount code for your customers." />
      )}
      <ul className="stack list-reset">
        {!loading && (data || []).map((c) => {
          const expired = c.expiresAt && new Date(c.expiresAt) < now;
          const exhausted = c.usageLimit && c.usedCount >= c.usageLimit;
          return (
            <li key={idOf(c)} className={`card admin-simple ${c.isActive ? "" : "is-off"}`}>
              <div className="summary-line">
                <strong>{c.code}</strong>
                <span className="admin-meta">
                  {expired && <span className="badge badge-bad">Expired</span>}
                  {exhausted && <span className="badge badge-warn">Used up</span>}
                  <span className={`badge ${c.isActive ? "badge-good" : "badge-off"}`}>{c.isActive ? "Active" : "Off"}</span>
                </span>
              </div>
              <small className="muted">
                {c.type === "percentage" ? `${c.value}% off` : `${formatMoney(c.value)} off`} · min spend {formatMoney(c.minSpend)} · used {c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""} · {c.perCustomerLimit}× per customer
                {c.expiresAt ? ` · expires ${formatDate(c.expiresAt)}` : " · no expiry"}
              </small>
              <div className="admin-actions">
                <button type="button" className="btn btn-small btn-outline" onClick={() => openEdit(c)} aria-label={`Edit ${c.code}`}>Edit</button>
                <button type="button" className="btn btn-small btn-outline" onClick={() => setActive(c, !c.isActive)} aria-label={`${c.isActive ? "Deactivate" : "Activate"} ${c.code}`}>{c.isActive ? "Deactivate" : "Activate"}</button>
                <button type="button" className="btn btn-small btn-danger" onClick={() => setDel({ coupon: c, blocked: null })} aria-label={`Delete ${c.code}`}>Delete</button>
              </div>
            </li>
          );
        })}
      </ul>

      <BottomSheet open={Boolean(form)} title={form?.id ? `Edit ${form.code}` : "New coupon"} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={save} className="stack" noValidate>
            {!form.id
              ? <FormField label="Code" value={form.code} maxLength={30} autoCapitalize="characters" onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} error={errors.code} hint="Letters, numbers, - and _ only" />
              : <div className="field"><label>Code</label><div className="readonly-box">{form.code} · codes can't be changed</div></div>}
            <div className="field">
              <label htmlFor="c-type">Type</label>
              <select id="c-type" value={form.type} onChange={set("type")}>
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (₱)</option>
              </select>
            </div>
            <FormField label={form.type === "fixed" ? "Discount (₱)" : "Discount (%)"} type="number" min="1" max={form.type === "fixed" ? undefined : "100"}
              step={form.type === "fixed" ? "0.01" : "1"} inputMode="decimal" value={form.value} onChange={set("value")} error={errors.value} />
            <FormField label="Minimum spend (₱)" type="number" min="0" step="0.01" inputMode="decimal" value={form.minSpend} onChange={set("minSpend")} error={errors.minSpend} />
            <FormField label="Expires on" type="date" min={tomorrow()} value={form.expiresAt} onChange={set("expiresAt")} error={errors.expiresAt}
              hint={form.hadExpiry ? "Leave as is to keep the current date." : "Optional. Leave blank for no expiry."} />
            <div className="row-2">
              <FormField label="Total uses" type="number" min="1" step="1" inputMode="numeric" value={form.usageLimit} onChange={set("usageLimit")} error={errors.usageLimit} hint="Blank = unlimited" />
              <FormField label="Uses per customer" type="number" min="1" step="1" inputMode="numeric" value={form.perCustomerLimit} onChange={set("perCustomerLimit")} error={errors.perCustomerLimit} />
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn btn-outline" onClick={() => setForm(null)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : form.id ? "Save changes" : "Create coupon"}</button>
            </div>
          </form>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(del)}
        title={del?.blocked ? "Can't delete this coupon" : "Delete this coupon?"}
        tone="danger" confirmLabel="Delete permanently" busy={busy}
        hideConfirm={Boolean(del?.blocked)} cancelLabel={del?.blocked ? "Close" : "Cancel"}
        onConfirm={doDelete} onCancel={() => setDel(null)}
        message={del && (del.blocked
          ? <p>{friendlyMessage(del.blocked)}</p>
          : <p>Coupon <strong>{del.coupon.code}</strong> will be removed permanently. To just stop customers using it, deactivate it instead.</p>)}
      >
        {del?.blocked && del.coupon.isActive && (
          <button type="button" className="btn btn-primary" onClick={deactivateInstead} disabled={busy}>Deactivate instead</button>
        )}
      </ConfirmDialog>
    </>
  );
}
