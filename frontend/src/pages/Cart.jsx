import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import QuantityStepper from "../components/QuantityStepper.jsx";
import BookCover from "../components/BookCover.jsx";
import EmptyState from "../components/EmptyState.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import { TrashIcon } from "../components/Icons.jsx";
import { formatMoney } from "../utils/currency.js";
import { friendlyMessage } from "../utils/errors.js";

export default function Cart() {
  const { cart, loading, syncing, setQuantity, removeItem, clear } = useCart();
  const { isAuthenticated } = useAuth();
  const { online } = useNetwork();
  const { toast } = useToast();
  const navigate = useNavigate();
  useDocumentTitle("Your cart");
  const [askClear, setAskClear] = useState(false);

  const run = (fn) => fn().catch((err) => toast(friendlyMessage(err), "error"));

  if (loading) return <SkeletonLoader variant="list" count={3} />;
  if (cart.items.length === 0) {
    return <EmptyState icon="🛒" title="Your cart is empty" text="Browse the catalog and add some books." actionLabel="Browse books" actionTo="/products" />;
  }

  const checkout = () => navigate(isAuthenticated ? "/checkout" : "/login", { state: { from: "/checkout" } });
  const blocked = cart.items.some((i) => i.available === false);

  return (
    <>
      <div className="section-head">
        <h1>Cart ({cart.itemCount})</h1>
        <button type="button" className="btn btn-small btn-outline" onClick={() => setAskClear(true)}>Clear</button>
      </div>
      {!isAuthenticated && <p className="alert alert-info">You're browsing as a guest. Log in at checkout to save your cart.</p>}
      <ul className="stack list-reset">
        {cart.items.map((i) => (
          <li key={i.book.id} className={`card cart-item ${i.available === false ? "unavailable" : ""}`}>
            <Link to={`/products/${i.book.id}`} aria-label={`View ${i.book.title}`}><BookCover book={i.book} className="cart-cover" /></Link>
            <div className="cart-info">
              <strong>{i.book.title}</strong>
              <span className="price">{formatMoney(i.book.price)}</span>
              {i.available === false && <small className="field-error">Not enough stock. Reduce quantity or remove.</small>}
              <div className="cart-actions">
                <QuantityStepper value={i.quantity} max={Math.min(Math.max(i.book.stock, 1), 99)} disabled={syncing}
                  onChange={(q) => run(() => setQuantity(i.book.id, q))} label={`Quantity of ${i.book.title}`} />
                <button type="button" className="icon-btn" aria-label={`Remove ${i.book.title}`} onClick={() => run(() => removeItem(i.book.id))}>
                  <TrashIcon />
                </button>
              </div>
            </div>
            <strong className="line-total">{formatMoney(i.lineTotal)}</strong>
          </li>
        ))}
      </ul>
      <ConfirmDialog open={askClear} title="Empty your cart?" confirmLabel="Empty cart" tone="danger"
        message={<p>All {cart.itemCount} item(s) will be removed from your cart.</p>}
        onCancel={() => setAskClear(false)} onConfirm={() => { setAskClear(false); run(clear); }} />
      <p className="muted">Final totals are confirmed by the store at checkout.</p>
      <div className="action-bar">
        <div>
          <small className="muted">Subtotal</small>
          <div className="price price-lg">{formatMoney(cart.subtotal)}</div>
        </div>
        <button type="button" className="btn btn-primary" disabled={!online && isAuthenticated || blocked || syncing} onClick={checkout}
          title={!online ? "Checkout needs an internet connection" : undefined}>
          {!online ? "Offline" : "Checkout"}
        </button>
      </div>
    </>
  );
}
