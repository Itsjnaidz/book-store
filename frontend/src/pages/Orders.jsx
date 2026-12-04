import { useState } from "react";
import { Link } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { ordersApi } from "../api/endpoints.js";
import StatusBadge, { statusLabel } from "../components/StatusBadge.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Pagination from "../components/Pagination.jsx";
import { formatDateTime, formatMoney, idOf } from "../utils/currency.js";

const FILTERS = ["", "pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "expired"];

export default function Orders() {
  useDocumentTitle("My orders");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch((s) => ordersApi.list({ status, page, limit: 10 }, s), [status, page]);

  return (
    <>
      <h1>My orders</h1>
      <div className="chips scroll-x" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f || "all"} type="button" className={`chip ${status === f ? "chip-active" : ""}`} aria-pressed={status === f}
            onClick={() => { setStatus(f); setPage(1); }}>
            {f ? statusLabel(f) : "All"}
          </button>
        ))}
      </div>
      {loading && <SkeletonLoader variant="list" count={3} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data && data.length === 0 && (
        <EmptyState icon="📦" title="No orders yet" text="Your orders will appear here." actionLabel="Browse books" actionTo="/products" />
      )}
      <ul className="stack list-reset">
        {!loading && (data || []).map((o) => (
          <li key={idOf(o)}>
            <Link to={`/orders/${idOf(o)}`} className="card row-card">
              <div>
                <strong>Order #{idOf(o).slice(-6).toUpperCase()}</strong>
                <p className="muted">{formatDateTime(o.createdAt)} · {o.items.length} item(s)</p>
                <StatusBadge status={o.status} />
              </div>
              <span className="price">{formatMoney(o.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Pagination meta={meta} onPage={setPage} />
    </>
  );
}
