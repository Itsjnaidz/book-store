import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import useAddToCart from "../hooks/useAddToCart.js";
import { booksApi, categoriesApi, courseListsApi } from "../api/endpoints.js";
import ProductCard from "../components/ProductCard.jsx";
import BookCover from "../components/BookCover.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import { SearchIcon } from "../components/Icons.jsx";
import { formatDate, formatMoney, idOf } from "../utils/currency.js";
import { useNetwork } from "../context/NetworkStatusContext.jsx";

export default function Home() {
  const navigate = useNavigate();
  const { online } = useNetwork();
  const [q, setQ] = useState("");
  const { add, addingId } = useAddToCart();
  const featured = useFetch((s) => booksApi.list({ limit: 8, sort: "newest" }, s), []);
  const cats = useFetch((s) => categoriesApi.list(s), []);
  const pre = useFetch((s) => booksApi.preorders(s), []);
  const lists = useFetch((s) => courseListsApi.list(s), []);

  const onSearch = (e) => {
    e.preventDefault();
    navigate(`/products?search=${encodeURIComponent(q.trim())}`);
  };
  const shelf = (featured.data || []).slice(0, 3);

  return (
    <>
      <section className="hero" aria-labelledby="hero-h">
        <div className="hero-copy">
          <h1 id="hero-h">Your syllabus, in one cart.</h1>
          <p>Search by title, author or course code. Pre-order upcoming editions and pay securely online.</p>
          <form role="search" className="hero-search" onSubmit={onSearch}>
            <label htmlFor="home-search" className="sr-only">Search books, authors or course codes</label>
            <input id="home-search" type="search" placeholder="Try “Clean Code” or ITE101" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="btn btn-mark"><SearchIcon width={20} height={20} />Search</button>
          </form>
          {lists.data && lists.data.length > 0 && (
            <div className="hero-codes">
              <span>Your course:</span>
              {lists.data.slice(0, 6).map((l) => (
                <Link key={idOf(l)} to={`/course-lists/${l.courseCode}`} className="code-chip">{l.courseCode}</Link>
              ))}
            </div>
          )}
        </div>
        <div className="hero-books" aria-hidden="true">
          {shelf.map((b, i) => <div key={idOf(b)} className={`hero-book hb-${i}`}><BookCover book={b} /></div>)}
        </div>
      </section>

      <section className="strip" aria-label="What you can do here">
        <Link to="/course-lists"><strong>Course lists</strong><span>Add every required book for a course at once.</span></Link>
        <Link to="/products"><strong>Pre-orders</strong><span>Reserve next editions before they are released.</span></Link>
        <Link to="/ai-assistant"><strong>AI book finder</strong><span>Describe what you need and get matching books.</span></Link>
      </section>

      <section aria-labelledby="cat-h">
        <div className="section-head"><h2 id="cat-h">Shop by subject</h2></div>
        <div className="cat-tiles">
          {(cats.data || []).map((c) => (
            <Link key={idOf(c)} className="cat-tile" to={`/products?category=${idOf(c)}`}>
              <strong>{c.name}</strong>
              {c.description && <span>{c.description}</span>}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="feat-h">
        <div className="section-head"><h2 id="feat-h">New on the shelf</h2><Link to="/products">See all books</Link></div>
        {featured.loading && <SkeletonLoader count={4} />}
        <ErrorAlert error={featured.error} onRetry={featured.reload} />
        <div className="grid-2">
          {(featured.data || []).map((b) => (
            <ProductCard key={idOf(b)} book={b} onAdd={add} adding={addingId === idOf(b)} offline={!online} />
          ))}
        </div>
      </section>

      {pre.data && pre.data.length > 0 && (
        <section aria-labelledby="pre-h" className="band">
          <div className="section-head"><h2 id="pre-h">Coming soon: reserve your copy</h2></div>
          <div className="pre-grid">
            {pre.data.map((b) => (
              <Link key={idOf(b)} to={`/products/${idOf(b)}`} className="pre-card">
                <div className="pre-cover"><BookCover book={b} /></div>
                <div>
                  <strong>{b.title}</strong>
                  <p className="muted">{b.author}</p>
                  <p>Releases {formatDate(b.releaseDate)}</p>
                  <span className="price-tag">{formatMoney(b.price)}</span>
                  <p className="muted">{b.copiesLeft} copies left</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
