import { Link, Outlet } from "react-router-dom";

export default function PublicAuthLayout() {
  return (
    <div className="public-auth-page">
      <header className="public-topbar">
        <Link to="/" className="public-brand">
          <span className="public-brand-mark">CB</span>
          <span>Campus Books</span>
        </Link>

        <Link to="/get-started" className="public-top-link">
          ← Back to options
        </Link>
      </header>

      <main className="public-auth-main">
        <Outlet />
      </main>

      <footer className="public-auth-footer">
        © Campus Books · Your campus bookstore
      </footer>
    </div>
  );
}