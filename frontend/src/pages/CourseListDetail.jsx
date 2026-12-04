import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import { courseListsApi } from "../api/endpoints.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { formatMoney, formatDate } from "../utils/currency.js";
import { friendlyMessage } from "../utils/errors.js";

const LABEL = { available: "In stock", pre_order: "Pre-order", out_of_stock: "Out of stock", unavailable: "Unavailable" };

export default function CourseListDetail() {
  const { code } = useParams();
  const { isAuthenticated } = useAuth();
  const { refresh } = useCart();
  const { online } = useNetwork();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { data: list, loading, error, reload } = useFetch((s) => courseListsApi.get(code, s), [code]);
  const [busy, setBusy] = useState(false);
  const [withRec, setWithRec] = useState(false);

  const addAll = async () => {
    if (!isAuthenticated) return navigate("/login", { state: { from: `/course-lists/${code}` } });
    setBusy(true);
    try {
      const { data } = await courseListsApi.addToCart(list.id, withRec);
      await refresh();
      toast(`Added ${data.added.length} book(s)${data.skipped.length ? `, skipped ${data.skipped.length}` : ""}`, "success");
    } catch (err) { toast(friendlyMessage(err), "error"); }
    finally { setBusy(false); }
  };

  if (loading) return <SkeletonLoader variant="list" count={3} />;
  if (error) return (<><PageHeader title="Course list" back /><ErrorAlert error={error} onRetry={reload} /></>);
  if (!list) return null;

  return (
    <>
      <PageHeader title={list.courseCode} back />
      <h2>{list.courseTitle}</h2>
      <p className="muted">{list.term}{list.instructor ? ` · ${list.instructor}` : ""}</p>
      <ul className="stack list-reset">
        {list.items.map((i) => (
          <li key={i.bookId}>
            <Link to={`/products/${i.bookId}`} className="card row-card">
              <div>
                <strong>{i.title}</strong>
                <p className="muted">{i.author}</p>
                <span className={`chip ${i.requirement === "required" ? "chip-active" : ""}`}>{i.requirement}</span>{" "}
                <span className={`stock stock-${i.status === "available" ? "in" : i.status === "pre_order" ? "pre" : "out"}`}>
                  {LABEL[i.status] || i.status}{i.status === "pre_order" && i.releaseDate ? ` · ${formatDate(i.releaseDate)}` : ""}
                </span>
              </div>
              <span className="price">{formatMoney(i.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="card">
        <div className="summary-line"><span>Required books total</span><strong>{formatMoney(list.summary.requiredTotal)}</strong></div>
        {!list.summary.complete && <small className="field-error">Some required books are currently unavailable.</small>}
        <label className="check"><input type="checkbox" checked={withRec} onChange={(e) => setWithRec(e.target.checked)} /> Include recommended books</label>
      </div>
      <div className="action-bar">
        <button type="button" className="btn btn-primary btn-block" disabled={busy || (!online && isAuthenticated)} onClick={addAll}>
          {busy ? "Adding…" : "Add list to cart"}
        </button>
      </div>
    </>
  );
}
