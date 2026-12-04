import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { couponsApi, ordersApi } from "../api/endpoints.js";
import { useCart } from "../context/CartContext.jsx";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import FormField from "../components/FormField.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import EmptyState from "../components/EmptyState.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { newIdempotencyKey } from "../utils/idempotency.js";
import { validateShipping } from "../utils/validators.js";
import { fieldErrors, friendlyMessage } from "../utils/errors.js";
import { formatMoney, idOf } from "../utils/currency.js";

export default function Checkout() {
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const { online } = useNetwork();
  const navigate = useNavigate();
  useDocumentTitle("Checkout");

  const [shipping, setShipping] = useState({ fullName: user?.name || "", phone: "", address: "", city: "", postalCode: "" });
  const [errors, setErrors] = useState({});
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null); // server preview {code, subtotal, discount, total}
  const [couponError, setCouponError] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [orderId, setOrderId] = useState(null); // order created but payment not started yet

  // One Idempotency-Key per checkout attempt; a new key is created only when the order details change.
  const keyRef = useRef(newIdempotencyKey());
  const lastSig = useRef("");
  const signature = JSON.stringify([shipping, coupon?.code || "", cart.items.map((i) => [i.book.id, i.quantity])]);
  useEffect(() => {
    if (lastSig.current && lastSig.current !== signature) {
      keyRef.current = newIdempotencyKey();
      setOrderId(null);
    }
    lastSig.current = signature;
  }, [signature]);

  // A coupon preview is only valid for the cart it was priced against.
  useEffect(() => { setCoupon(null); }, [cart.subtotal]);

  if (cart.items.length === 0 && !orderId) {
    return <EmptyState icon="🛒" title="Nothing to check out" text="Your cart is empty." actionLabel="Browse books" actionTo="/products" />;
  }

  const set = (k) => (e) => setShipping((s) => ({ ...s, [k]: e.target.value }));

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return setCouponError("Enter a coupon code");
    setCouponBusy(true);
    setCouponError("");
    try {
      const { data } = await couponsApi.validate(code);
      setCoupon(data);
    } catch (err) {
      setCoupon(null);
      setCouponError(friendlyMessage(err));
    } finally {
      setCouponBusy(false);
    }
  };

  const startPayment = async (id) => {
    const { data } = await ordersApi.pay(id);
    window.location.href = data.checkoutUrl; // hosted PayMongo/Maya checkout
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const v = validateShipping(shipping);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSubmitting(true);
    setError(null);
    try {
      let id = orderId;
      if (!id) {
        const body = { shipping: { ...shipping, postalCode: shipping.postalCode.trim() || undefined } };
        if (coupon) body.couponCode = coupon.code;
        const { data } = await ordersApi.checkout(body, keyRef.current);
        id = idOf(data);
        setOrderId(id);
      }
      await startPayment(id); // browser leaves the app here
    } catch (err) {
      setError(err);
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      if (err.status === 409) refresh().catch(() => {}); // stock conflict: reload the authoritative cart
      if (err.code && err.code.startsWith("COUPON_")) { setCoupon(null); setCouponError(friendlyMessage(err)); }
      setSubmitting(false);
    }
  };

  const total = coupon ? coupon.total : cart.subtotal;

  return (
    <>
      <PageHeader title="Checkout" back />
      <form onSubmit={submit} noValidate className="stack">
        <section aria-labelledby="ship-h" className="card stack">
          <h2 id="ship-h">Shipping details</h2>
          <FormField label="Full name" autoComplete="name" value={shipping.fullName} onChange={set("fullName")} error={errors.fullName} />
          <FormField label="Phone" type="tel" inputMode="tel" autoComplete="tel" value={shipping.phone} onChange={set("phone")} error={errors.phone} />
          <FormField label="Address" autoComplete="street-address" value={shipping.address} onChange={set("address")} error={errors.address} />
          <div className="row-2">
            <FormField label="City" autoComplete="address-level2" value={shipping.city} onChange={set("city")} error={errors.city} />
            <FormField label="Postal code" autoComplete="postal-code" value={shipping.postalCode} onChange={set("postalCode")} error={errors.postalCode} />
          </div>
        </section>

        <section aria-labelledby="coupon-h" className="card stack">
          <h2 id="coupon-h">Coupon</h2>
          <div className="coupon-row">
            <FormField label="Coupon code" value={couponInput} maxLength={30} autoCapitalize="characters"
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())} error={couponError} />
            <button type="button" className="btn btn-outline" onClick={applyCoupon} disabled={couponBusy || !online}>
              {couponBusy ? "Checking…" : "Apply"}
            </button>
          </div>
          {coupon && <p className="alert alert-success">Coupon {coupon.code} applied: −{formatMoney(coupon.discount)}</p>}
        </section>

        <section aria-labelledby="sum-h" className="card">
          <h2 id="sum-h">Order summary</h2>
          <ul className="list-reset summary-list">
            {cart.items.map((i) => (
              <li key={i.book.id}><span>{i.quantity} × {i.book.title}</span><span>{formatMoney(i.lineTotal)}</span></li>
            ))}
          </ul>
          <div className="summary-line"><span>Subtotal</span><span>{formatMoney(cart.subtotal)}</span></div>
          {coupon && <div className="summary-line"><span>Discount</span><span>−{formatMoney(coupon.discount)}</span></div>}
          <div className="summary-line total"><span>Estimated total</span><span>{formatMoney(total)}</span></div>
          <small className="muted">The store confirms the final amount (including any fees) when your order is created.</small>
        </section>

        <ErrorAlert error={error} />
        {orderId && !error && <p className="alert alert-info">Order created. Redirecting to payment…</p>}
        {error?.status === 409 && <Link to="/cart" className="btn btn-outline">Review cart</Link>}

        <div className="action-bar">
          <div><small className="muted">Total</small><div className="price price-lg">{formatMoney(total)}</div></div>
          <button type="submit" className="btn btn-primary" disabled={submitting || !online}
            title={!online ? "Checkout needs an internet connection" : undefined}>
            {!online ? "Offline" : submitting ? "Processing…" : orderId ? "Retry payment" : "Place order & pay"}
          </button>
        </div>
      </form>
    </>
  );
}
