import { memo } from "react";
import { Link } from "react-router-dom";
import BookCover from "./BookCover.jsx";
import { formatMoney, formatDate, idOf } from "../utils/currency.js";

export function bookAvailability(book) {
  const upcoming = book.isPreOrder && book.releaseDate && new Date(book.releaseDate) > new Date();
  if (upcoming) return { key: "pre", label: `Pre-order · ${formatDate(book.releaseDate)}` };
  if (book.stock <= 0) return { key: "out", label: "Out of stock" };
  if (book.stock <= 5) return { key: "low", label: `Only ${book.stock} left` };
  return { key: "in", label: "In stock" };
}

function ProductCard({ book, onAdd, adding, offline }) {
  const id = idOf(book);
  const a = bookAvailability(book);
  return (
    <article className="card product-card">
      <Link to={`/products/${id}`} className="product-link" aria-label={`View ${book.title}`}>
        <BookCover book={book} />
        <h3 className="product-title">{book.title}</h3>
        <p className="muted product-author">{book.author}</p>
      </Link>
      <div className="product-meta">
        <strong className="price-tag">{formatMoney(book.price)}</strong>
        <span className={`stock stock-${a.key}`}>{a.label}</span>
      </div>
      <button type="button" className="btn btn-primary btn-block" disabled={a.key === "out" || adding}
        onClick={() => onAdd(book)} title={offline ? "Offline: changes sync when you're back online" : undefined}>
        {a.key === "out" ? "Unavailable" : adding ? "Adding…" : a.key === "pre" ? "Pre-order" : "Add to cart"}
      </button>
    </article>
  );
}
export default memo(ProductCard);
