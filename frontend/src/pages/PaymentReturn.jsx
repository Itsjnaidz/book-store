import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ordersApi } from "../api/endpoints.js";
import { useCart } from "../context/CartContext.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import { formatMoney } from "../utils/currency.js";
import { friendlyMessage } from "../utils/errors.js";

// Informational landing pages ONLY. They never mark an order paid: they ask the backend
// (GET /orders/:id/payment-status, which verifies with the gateway) and display its answer.
export default function PaymentReturn({ outcome }) {
  const [params] = useSearchParams();
  const orderId = params.get("orderId");
  const { refresh } = useCart();
  const [state, setState] = useState({ loading: true, status: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    if (!orderId) { setState({ loading: false, status: null, error: null }); return undefined; }
    const controller = new AbortController();
    let timer;
    ordersApi.paymentStatus(orderId, controller.signal)
      .then(({ data }) => {
        setState({ loading: false, status: data, error: null });
        if (data.paymentStatus === "paid") refresh().catch(() => {});
        // The webhook can arrive a moment after the redirect: re-check a few times.
        if (outcome === "success" && data.paymentStatus === "unpaid" && attempt < 5) {
          timer = setTimeout(() => setAttempt((a) => a + 1), 3000);
        }
      })
      .catch((error) => { if (error.name !== "AbortError") setState({ loading: false, status: null, error }); });
    return () => { controller.abort(); clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, attempt, outcome]);

  const retryPay = async () => {
    setPayError("");
    try {
      const { data } = await ordersApi.pay(orderId);
      window.location.href = data.checkoutUrl;
    } catch (err) { setPayError(friendlyMessage(err)); }
  };

  const s = state.status;
  const paid = s?.paymentStatus === "paid";
  const confirming = outcome === "success" && s?.paymentStatus === "unpaid" && attempt < 5;

  let title = outcome === "success" ? "Checking your payment…" : "Payment cancelled";
  if (paid) title = "Payment confirmed 🎉";
  else if (s?.paymentStatus === "under_review") title = "Payment under review";
  else if (outcome === "success" && !confirming && s) title = "Payment not confirmed yet";

  return (
    <section className="center-card" aria-live="polite">
      <h1>{title}</h1>
      {!orderId && <p className="alert alert-error">No order reference found.</p>}
      {state.loading && <p className="muted">Asking the store for the latest status…</p>}
      <ErrorAlert error={state.error} />
      {s && (
        <div className="card stack">
          <div className="summary-line"><span>Order status</span><StatusBadge status={s.orderStatus} /></div>
          <div className="summary-line"><span>Payment</span><strong>{s.paymentStatus.replace("_", " ")}</strong></div>
          <div className="summary-line"><span>Total</span><strong>{formatMoney(s.total)}</strong></div>
        </div>
      )}
      {confirming && <p className="muted">Waiting for the payment gateway to confirm…</p>}
      {outcome === "success" && s && !paid && !confirming && s.paymentStatus === "unpaid" && (
        <p className="muted">We haven't received confirmation yet. It may still arrive. Check your order page in a minute.</p>
      )}
      {outcome === "cancelled" && s?.paymentStatus === "unpaid" && (
        <p className="muted">Your order is still reserved for a short time. You can try paying again.</p>
      )}
      {payError && <p className="alert alert-error" role="alert">{payError}</p>}
      <div className="stack">
        {outcome === "cancelled" && s?.paymentStatus === "unpaid" && (
          <button type="button" className="btn btn-primary btn-block" onClick={retryPay}>Try payment again</button>
        )}
        {orderId && <Link to={`/orders/${orderId}`} className="btn btn-outline btn-block">View order</Link>}
        <Link to="/products" className="btn btn-outline btn-block">Continue shopping</Link>
      </div>
    </section>
  );
}
