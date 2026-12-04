import { useState } from "react";
import { useParams } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import { ordersApi } from "../api/endpoints.js";
import StatusBadge from "../components/StatusBadge.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { formatDateTime, formatMoney } from "../utils/currency.js";
import { friendlyMessage } from "../utils/errors.js";

export default function OrderDetail() {
  const { id } = useParams();
  const { online } = useNetwork();
  const { toast } = useToast();
  const { data: order, loading, error, reload } = useFetch((s) => ordersApi.get(id, s), [id]);
  const [busy, setBusy] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  useDocumentTitle(order ? `Order #${order._id.slice(-6).toUpperCase()}` : "Order");

  const pay = async () => {
    setBusy(true);
    try {
      const { data } = await ordersApi.pay(id);
      window.location.href = data.checkoutUrl;
    } catch (err) { toast(friendlyMessage(err), "error"); setBusy(false); reload(); }
  };
  const cancel = async () => {
    setAskCancel(false);
    setBusy(true);
    try {
      await ordersApi.cancel(id);
      toast("Order cancelled", "success");
      reload();
    } catch (err) { toast(friendlyMessage(err), "error"); reload(); }
    finally { setBusy(false); }
  };

  if (loading) return <SkeletonLoader variant="list" count={3} />;
  if (error) return (<><PageHeader title="Order" back /><ErrorAlert error={error.status === 404 ? { ...error, message: "Order not found." } : error} onRetry={reload} /></>);
  if (!order) return null;
  const pending = order.status === "pending_payment";

  return (
    <>
      <PageHeader title={`Order #${order._id.slice(-6).toUpperCase()}`} back />
      <div className="stack">
        <div className="card stack">
          <div className="summary-line"><span>Status</span><StatusBadge status={order.status} /></div>
          <div className="summary-line"><span>Placed</span><span>{formatDateTime(order.createdAt)}</span></div>
          {order.paidAt && <div className="summary-line"><span>Paid</span><span>{formatDateTime(order.paidAt)}</span></div>}
          {order.amountMismatch && <p className="alert alert-error">Payment amount under review. Please contact the store.</p>}
          {order.hasPreOrder && order.fulfillAfter && <p className="alert alert-info">Pre-order items ship after {formatDateTime(order.fulfillAfter)}.</p>}
        </div>

        <section className="card" aria-labelledby="items-h">
          <h2 id="items-h">Items</h2>
          <ul className="list-reset summary-list">
            {order.items.map((i) => (
              <li key={i.book}><span>{i.quantity} × {i.title}</span><span>{formatMoney(i.price * i.quantity)}</span></li>
            ))}
          </ul>
          <div className="summary-line"><span>Subtotal</span><span>{formatMoney(order.subtotal)}</span></div>
          {order.discount > 0 && <div className="summary-line"><span>Discount {order.couponCode && `(${order.couponCode})`}</span><span>−{formatMoney(order.discount)}</span></div>}
          {order.shippingFee > 0 && <div className="summary-line"><span>Shipping</span><span>{formatMoney(order.shippingFee)}</span></div>}
          <div className="summary-line total"><span>Total</span><span>{formatMoney(order.total)}</span></div>
        </section>

        <section className="card" aria-labelledby="ship-h">
          <h2 id="ship-h">Shipping to</h2>
          <p>{order.shipping.fullName}<br />{order.shipping.address}, {order.shipping.city} {order.shipping.postalCode}<br />{order.shipping.phone}</p>
        </section>

        {order.statusHistory?.length > 0 && (
          <section className="card" aria-labelledby="hist-h">
            <h2 id="hist-h">Status history</h2>
            <ol className="timeline">
              {order.statusHistory.map((h, idx) => (
                <li key={idx}><StatusBadge status={h.status} /> <small className="muted">{formatDateTime(h.at)}</small>{h.note && <p>{h.note}</p>}</li>
              ))}
            </ol>
          </section>
        )}

        <ConfirmDialog open={askCancel} title="Cancel this order?" confirmLabel="Cancel order" cancelLabel="Keep order" tone="danger"
          message={<p>The books are released back to the store. This can't be undone.</p>}
          onCancel={() => setAskCancel(false)} onConfirm={cancel} />
        <button type="button" className="btn btn-outline btn-block" onClick={reload}>Refresh status</button>
        {pending && (
          <div className="action-bar">
            <button type="button" className="btn btn-outline" disabled={busy || !online} onClick={() => setAskCancel(true)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy || !online} onClick={pay}
              title={!online ? "Payment needs an internet connection" : undefined}>{busy ? "Please wait…" : "Pay now"}</button>
          </div>
        )}
      </div>
    </>
  );
}
