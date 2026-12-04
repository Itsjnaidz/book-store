import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import BottomNav from "./BottomNav.jsx";
import OfflineBanner from "./OfflineBanner.jsx";
import { SearchIcon } from "./Icons.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export function BrandMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#fff" />
      <path d="M12 14h18a3 3 0 0 1 2 1v37l-4-4H12zM52 14H34a3 3 0 0 0-2 1v37l4-4h16z" fill="#0f1a33" />
      <rect x="16" y="24" width="12" height="6" fill="#ffe04a" />
    </svg>
  );
}

// App shell: semantic header / main / footer. Phone = bottom nav; desktop = top menu.
export default function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();
  const [q, setQ] = useState("");
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  const search = (e) => {
    e.preventDefault();
    navigate(`/products?search=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">Skip to main content</a>
      <header className="app-header">
        <div className="wrap header-inner">
          <Link to="/store" className="brand" aria-label="Campus Books home"><BrandMark /><span>Campus Books</span></Link>
          <form role="search" className="header-search" onSubmit={search}>
            <label htmlFor="hdr-search" className="sr-only">Search books</label>
            <input id="hdr-search" type="search" placeholder="Search title, author or course code" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" aria-label="Search"><SearchIcon width={20} height={20} /></button>
          </form>
          <BottomNav />
        </div>
      </header>
      <OfflineBanner />
      <main className="app-main wrap" id="main" tabIndex={-1}><Outlet /></main>
      <footer className="app-footer">
        <div className="wrap footer-grid">
          <div>
            <strong className="footer-brand">Campus Books</strong>
            <p>Textbooks and reading lists for your courses, ordered from your phone or computer.</p>
          </div>
          <nav aria-label="Shop">
            <h2>Shop</h2>
            <Link to="/products">All books</Link>
            <Link to="/course-lists">Course lists</Link>
            <Link to="/ai-assistant">AI book finder</Link>
          </nav>
          <nav aria-label="Account">
            <h2>Account</h2>
            <Link to="/cart">Cart</Link>
            <Link to="/orders">My orders</Link>
            {isAuthenticated ? <Link to="/account">My account</Link> : <Link to="/login">Log in</Link>}
            {isAdmin && <Link to="/admin">Admin console</Link>}
          </nav>
        </div>
        <div className="wrap footer-base"><small>© Campus Books · All prices in Philippine pesos (₱)</small></div>
      </footer>
    </div>
  );
}
