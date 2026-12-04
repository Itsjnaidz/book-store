import { useState } from "react";
import useFetch from "../../hooks/useFetch.js";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";
import { adminApi } from "../../api/endpoints.js";
import SkeletonLoader from "../../components/SkeletonLoader.jsx";
import ErrorAlert from "../../components/ErrorAlert.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Pagination from "../../components/Pagination.jsx";
import { formatDateTime, idOf } from "../../utils/currency.js";

// Read-only audit trail of every stock change (who, when, why, before → after).
export default function AdminStockLog() {
  useDocumentTitle("Stock log · Admin");
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch((s) => adminApi.stockLogs({ page, limit: 15 }, s), [page]);

  return (
    <>
      {meta && !loading && <p className="list-count" role="status">{meta.total} stock change{meta.total === 1 ? "" : "s"} recorded</p>}
      {loading && <SkeletonLoader variant="list" count={4} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data?.length === 0 && <EmptyState icon="🧾" title="No stock changes yet" text="Adjustments made from the Books page appear here." />}
      <ul className="stack list-reset">
        {!loading && (data || []).map((l) => {
          const d = l.newStock - l.previousStock;
          return (
            <li key={idOf(l)} className="card admin-simple">
              <div className="summary-line">
                <strong>{l.book?.title || "Deleted book"}</strong>
                <span className={`delta ${d > 0 ? "delta-up" : d < 0 ? "delta-down" : "delta-flat"}`}>{d > 0 ? "+" : ""}{d}</span>
              </div>
              <small className="muted">{l.previousStock} → {l.newStock} · {l.reason}</small>
              <small className="muted">{formatDateTime(l.createdAt)} · {l.actor === "system" ? "System" : "Admin"}</small>
            </li>
          );
        })}
      </ul>
      <Pagination meta={meta} onPage={setPage} />
    </>
  );
}
