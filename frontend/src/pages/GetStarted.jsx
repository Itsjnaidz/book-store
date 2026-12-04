import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import SkeletonLoader from "../components/SkeletonLoader.jsx";

export default function GetStarted() {
  const { isAuthenticated, loading } = useAuth();

  useDocumentTitle("Get Started");

  if (loading) {
    return <SkeletonLoader variant="list" count={2} />;
  }

  if (isAuthenticated) {
    return <Navigate to="/store" replace />;
  }

  return (
    <div className="start-page">
      <header className="public-topbar">
        <Link to="/" className="public-brand">
          <span className="public-brand-mark">CB</span>
          <span>Campus Books</span>
        </Link>

        <Link to="/" className="public-top-link">
          ← Back to home
        </Link>
      </header>

      <main className="start-main">
        <section className="start-card">
          <span className="welcome-eyebrow">LET'S GET STARTED</span>

          <h1>Welcome to Campus Books.</h1>

          <p className="start-description">
            Choose how you would like to continue.
            Access your bookstore account or create a new one.
          </p>

          <div className="start-options">
            <article className="start-option">
              <div className="start-option-icon">↗</div>

              <div>
                <span className="start-option-label">ALREADY A MEMBER?</span>
                <h2>Log in</h2>
                <p>
                  Welcome back! Sign in to access your
                  bookstore and existing orders.
                </p>
              </div>

              <Link to="/login" className="btn btn-primary btn-block">
                Log in to your account
              </Link>
            </article>

            <article className="start-option">
              <div className="start-option-icon start-option-icon-yellow">
                ✦
              </div>

              <div>
                <span className="start-option-label">NEW TO CAMPUS BOOKS?</span>
                <h2>Create an account</h2>
                <p>
                  Join Campus Books and start exploring
                  your course materials.
                </p>
              </div>

              <Link to="/register" className="btn btn-mark btn-block">
                Create an account
              </Link>
            </article>
          </div>

          <p className="start-back">
            <Link to="/">Return to the welcome page</Link>
          </p>
        </section>
      </main>
    </div>
  );
}