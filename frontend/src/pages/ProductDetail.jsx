import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import useAddToCart from "../hooks/useAddToCart.js";
import { booksApi } from "../api/endpoints.js";
import BookCover from "../components/BookCover.jsx";
import { bookAvailability } from "../components/ProductCard.jsx";
import QuantityStepper from "../components/QuantityStepper.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { formatMoney, formatDate, idOf } from "../utils/currency.js";

export default function ProductDetail() {
  const { id } = useParams();
  const { data: book, loading, error, reload } = useFetch((s) => booksApi.get(id, s), [id]);
  useDocumentTitle(book?.title || "Book details");
  const { add, addingId } = useAddToCart();
  const [qty, setQty] = useState(1);

  if (loading) return <SkeletonLoader variant="list" count={3} />;
  if (error) {
    return (
      <>
        <PageHeader title="Book" back />
        <ErrorAlert error={error.status === 404 ? { ...error, message: "This book could not be found." } : error} onRetry={reload} />
        <Link to="/products" className="btn btn-outline">Back to catalog</Link>
      </>
    );
  }
  if (!book) return null;
  const a = bookAvailability(book);
  const max = Math.max(Math.min(book.stock, 99), 1);

  return (
    <>
      <PageHeader title="Book details" back />
      <article className="detail">
        <div className="detail-cover-wrap"><BookCover book={book} className="detail-cover" /></div>
        <div className="detail-info">
        <h2>{book.title}</h2>
        <p className="muted">by {book.author}</p>
        <div className="detail-tags">
          {book.category?.name && <span className="chip">{book.category.name}</span>}
          {book.courseCode && <span className="chip">{book.courseCode}</span>}
          <span className={`stock stock-${a.key}`}>{a.label}</span>
        </div>
        <p className="price price-lg">{formatMoney(book.price)}</p>
        {book.isPreOrder && book.releaseDate && a.key === "pre" && (
          <p className="alert alert-info">Pre-order: ships after the release date, {formatDate(book.releaseDate)}.</p>
        )}
        <section aria-labelledby="desc-h">
          <h3 id="desc-h">About this book</h3>
          <p>{book.description || "No description available."}</p>
          {book.isbn && <p className="muted">ISBN: {book.isbn}</p>}
        </section>
        </div>
      </article>

      <div className="action-bar">
        <QuantityStepper value={qty} max={max} onChange={setQty} disabled={a.key === "out"} />
        <button type="button" className="btn btn-primary" disabled={a.key === "out" || addingId === idOf(book)}
          onClick={() => add(book, qty)}>
          {a.key === "out" ? "Out of stock" : addingId ? "Adding…" : `Add · ${formatMoney(book.price * qty)}`}
        </button>
      </div>
    </>
  );
}
