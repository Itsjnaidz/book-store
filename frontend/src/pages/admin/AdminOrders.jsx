import { useState } from "react";
import useFetch from "../../hooks/useFetch.js";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";
import { ordersApi } from "../../api/endpoints.js";
import SkeletonLoader from "../../components/SkeletonLoader.jsx";
import ErrorAlert from "../../components/ErrorAlert.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import StatusBadge, { statusLabel } from "../../components/StatusBadge.jsx";
import BottomSheet from "../../components/BottomSheet.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import FormField from "../../components/FormField.jsx";
import Pagination from "../../components/Pagination.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { friendlyMessage } from "../../utils/errors.js";
import { formatDateTime, formatMoney, idOf } from "../../utils/currency.js";

const FILTERS = ["", "pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "expired"];
// Mirrors the backend state machine (admins can't mark paid/expired by hand). The server still enforces it.
const NEXT = { pending_payment: ["cancelled"], paid: ["processing"], processing: ["shipped"], shipped: ["delivered"] };
const ACTION = { processing: "Start processing", shipped: "Mark shipped", delivered: "Mark delivered", cancelled: "Cancel order" };

export default function AdminOrders() {
  useDocumentTitle("Orders · Admin");
  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch((s) => ordersApi.adminList({ status, page, limit: 10 }, s), [status, page]);
  const [sel, setSel] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // "cancel" | "sweep"

  const open = async (o) => {
    try { const { data: full } = await ordersApi.adminGet(idOf(o)); setNote(""); setSel(full); }
    catch (err) { toast(friendlyMessage(err), "error"); }
  };
  const run = async (fn, okMsg, { keepOpen = false } = {}) => {
    setBusy(true);
    try {
      await fn();
      toast(okMsg, "success");
      if (keepOpen) { const { data: full } = await ordersApi.adminGet(idOf(sel)); setSel(full); } else setSel(null);
      reload();
    } catch (err) { toast(friendlyMessage(err), "error"); }
    finally { setBusy(false); setConfirm(null); }
  };
  const move = (next) => {
    const body = { status: next };
    if (note.trim()) body.note = note.trim();
    return run(() => ordersApi.adminSetStatus(idOf(sel), body), `Order is now ${statusLabel(next).toLowerCase()}`);
  };

  const nexts = sel ? NEXT[sel.status] || [] : [];

  return (
    <>
      <div className="chips scroll-x" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f || "all"} type="button" className={`chip ${status === f ? "chip-active" : ""}`} aria-pressed={status === f}
            onClick={() => { setStatus(f); setPage(1); }}>{f ? statusLabel(f) : "All"}</button>
        ))}
      </div>
      {meta && !loading && <p className="list-count" role="status">{meta.total} order{meta.total === 1 ? "" : "s"}</p>}
      {loading && <SkeletonLoader variant="list" count={4} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data?.length === 0 && <EmptyState icon="📦" title="No orders" text={status ? "No orders with this status." : undefined} />}
      <ul className="stack list-reset">
        {!loading && (data || []).map((o) => (
          <li key={idOf(o)}>
            <button type="button" className="card row-card btn-reset" onClick={() => open(o)}>
              <div>
                <strong>#{idOf(o).slice(-6).toUpperCase()} · {o.user?.name || "Customer"}</strong>
                <p className="muted">{formatDateTime(o.createdAt)}</p>
                <StatusBadge status={o.status} />{o.amountMismatch && <span className="badge badge-bad"> Review</span>}
              </div>
              <span className="price">{formatMoney(o.total)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Pagination meta={meta} onPage={setPage} />
      <button type="button" className="btn btn-outline btn-block" disabled={busy} onClick={() => setConfirm("sweep")}>Run expiry sweep</button>
      <small className="muted">The sweep expires unpaid orders past their payment window and releases the reserved stock.</small>

      <BottomSheet open={Boolean(sel)} title={sel ? `Order #${idOf(sel).slice(-6).toUpperCase()}` : ""} onClose={() => setSel(null)}>
        {sel && (
          <div className="stack">
            <div className="summary-line"><span>Status</span><StatusBadge status={sel.status} /></div>
            {sel.amountMismatch && <p className="alert alert-error">Payment amount didn't match this order. Check it with the gateway before fulfilling.</p>}
            <p>{sel.user?.name} · {sel.user?.email}<br />{sel.shipping.fullName}, {sel.shipping.address}, {sel.shipping.city} · {sel.shipping.phone}</p>
            <ul className="list-reset summary-list">{sel.items.map((i, k) => <li key={k}><span>{i.quantity} × {i.title}</span><span>{formatMoney(i.price * i.quantity)}</span></li>)}</ul>
            {sel.discount > 0 && <div className="summary-line"><span>Discount {sel.couponCode && `(${sel.couponCode})`}</span><span>−{formatMoney(sel.discount)}</span></div>}
            <div className="summary-line total"><span>Total</span><span>{formatMoney(sel.total)}</span></div>

            {sel.statusHistory?.length > 0 && (
              <section aria-labelledby="oh-h">
                <h3 id="oh-h">History</h3>
                <ol className="timeline">
                  {sel.statusHistory.map((h, i) => <li key={i}><StatusBadge status={h.status} /> <small className="muted">{formatDateTime(h.at)}</small>{h.note && <p className="muted">{h.note}</p>}</li>)}
                </ol>
              </section>
            )}

            {sel.status === "pending_payment" && (
              <button type="button" className="btn btn-outline btn-block" disabled={busy}
                onClick={() => run(() => ordersApi.adminReconcile(idOf(sel)), "Checked with the payment gateway", { keepOpen: true })}>Reconcile payment with gateway</button>
            )}
            {nexts.length > 0 ? (
              <>
                <FormField label="Note (optional, saved in history)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
                <div className="stack">
                  {nexts.map((n) => (
                    <button key={n} type="button" className={`btn btn-block ${n === "cancelled" ? "btn-danger" : "btn-primary"}`} disabled={busy}
                      onClick={() => (n === "cancelled" ? setConfirm("cancel") : move(n))}>{ACTION[n]}</button>
                  ))}
                </div>
              </>
            ) : <p className="muted">This order is {statusLabel(sel.status).toLowerCase()}. No further status changes are possible.</p>}
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={confirm === "cancel"} title="Cancel this order?" tone="danger" confirmLabel="Cancel order" cancelLabel="Keep order" busy={busy}
        onConfirm={() => move("cancelled")} onCancel={() => setConfirm(null)}
        message={<p>The customer's reserved stock is released and the order can't be reopened.</p>} />
      <ConfirmDialog
        open={confirm === "sweep"} title="Run the expiry sweep?" confirmLabel="Run sweep" busy={busy}
        onConfirm={() => run(() => ordersApi.adminSweep(), "Expiry sweep done")} onCancel={() => setConfirm(null)}
        message={<p>Unpaid orders past their payment window will be expired and their stock released.</p>} />
    </>
  );
}
