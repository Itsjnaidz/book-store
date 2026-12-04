import { Link } from "react-router-dom";
import useFetch from "../../hooks/useFetch.js";
import { adminApi } from "../../api/endpoints.js";
import SkeletonLoader from "../../components/SkeletonLoader.jsx";
import ErrorAlert from "../../components/ErrorAlert.jsx";
import { statusLabel } from "../../components/StatusBadge.jsx";
import { formatMoney, idOf } from "../../utils/currency.js";

const QUICK = [
  ["/admin/books?new=1", "+ Add a book", "Create a new listing"],
  ["/admin/categories", "Categories", "Add, rename or remove"],
  ["/admin/coupons", "Coupons", "Create and edit discounts"],
  ["/admin/orders", "Orders", "Update fulfilment status"],
];

export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch((s) => adminApi.dashboard({}, s), []);
  if (loading) return <SkeletonLoader variant="list" count={4} />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!data) return null;
  return (
    <div className="stack">
      <nav className="quick-grid" aria-label="Quick actions">
        {QUICK.map(([to, title, sub]) => (
          <Link key={to} to={to} className="quick-card"><strong>{title}</strong><span>{sub}</span></Link>
        ))}
      </nav>

      <div className="grid-2">
        <div className="card stat"><small className="muted">Gross sales</small><strong>{formatMoney(data.sales.grossSales)}</strong></div>
        <div className="card stat"><small className="muted">Paid orders</small><strong>{data.sales.paidOrders}</strong></div>
        <div className="card stat"><small className="muted">Awaiting payment</small><strong>{data.orders.pending}</strong></div>
        <div className={`card stat ${data.needsReview > 0 ? "warn" : ""}`}><small className="muted">Needs review</small><strong>{data.needsReview}</strong></div>
      </div>
      <p className="muted">Discounts given so far: {formatMoney(data.sales.discountsGiven)}</p>

      <section className="card" aria-labelledby="bs-h">
        <h2 id="bs-h">Orders by status</h2>
        <ul className="list-reset summary-list">
          {Object.entries(data.orders.byStatus).map(([k, v]) => <li key={k}><span>{statusLabel(k)}</span><strong>{v}</strong></li>)}
        </ul>
      </section>

      <section className="card" aria-labelledby="ls-h">
        <div className="section-head">
          <h2 id="ls-h">Low stock ({data.inventory.lowStockCount})</h2>
          <button type="button" className="btn btn-small btn-outline" onClick={reload}>Refresh</button>
        </div>
        <small className="muted">At or below {data.inventory.threshold} copies. Tap a title to restock it.</small>
        {data.inventory.lowStock.length === 0 && <p>Everything is well stocked. 🎉</p>}
        <div>
          {data.inventory.lowStock.map((b) => (
            <Link key={idOf(b)} className="low-row" to={`/admin/books?search=${encodeURIComponent(b.title)}`}>
              <span>{b.title}</span><strong>{b.stock === 0 ? "Out" : b.stock}</strong>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
