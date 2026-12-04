import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import SkeletonLoader from "../components/SkeletonLoader.jsx";

export default function Welcome() {
  const { isAuthenticated, loading } = useAuth();

  useDocumentTitle("Welcome to Campus Books");

  if (loading) {
    return <SkeletonLoader variant="list" count={3} />;
  }

  if (isAuthenticated) {
    return <Navigate to="/store" replace />;
  }

  return (
    <div className="welcome-page">
      <header className="public-topbar">
        <Link to="/" className="public-brand">
          <span className="public-brand-mark">CB</span>
          <span>Campus Books</span>
        </Link>

        <span className="public-tagline">Your campus bookstore</span>
      </header>

      <main className="welcome-main">
        <section className="welcome-hero">
          <div className="welcome-copy">
            <span className="welcome-eyebrow">
              THE CAMPUS BOOKSTORE
            </span>

            <h1>
              Every course starts with the right book.
            </h1>

            <p>
              Find textbooks, discover course reading lists,
              and manage your book orders in one convenient place.
            </p>

            <div className="welcome-actions">
              <Link to="/get-started" className="btn btn-mark welcome-cta">
                Get started <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="welcome-note">
              <span className="welcome-note-dot" />
              A simpler way to find your course materials
            </div>
          </div>

          <div className="welcome-art" aria-hidden="true">
            <div className="welcome-art-circle" />

            <div className="welcome-book welcome-book-one">
              <span>IT 101</span>
              <strong>INTRODUCTION TO<br />COMPUTING</strong>
              <small>LEARN · BUILD · CREATE</small>
            </div>

            <div className="welcome-book welcome-book-two">
              <span>REFERENCE</span>
              <strong>THE ART OF<br />LEARNING</strong>
              <small>KNOWLEDGE FOR EVERY DAY</small>
            </div>

            <div className="welcome-book welcome-book-three">
              <span>STUDENT EDITION</span>
              <strong>PROGRAMMING<br />FUNDAMENTALS</strong>
              <small>START YOUR JOURNEY</small>
            </div>

            <div className="welcome-art-label">
              <span>READ</span>
              <span>LEARN</span>
              <span>GROW</span>
            </div>
          </div>
        </section>

        <section className="welcome-benefits">
          <div className="welcome-section-heading">
            <span className="welcome-eyebrow">WHAT YOU CAN DO</span>
            <h2>Your learning materials, all in one place.</h2>
          </div>

          <div className="welcome-benefit-grid">
            <article className="welcome-benefit">
              <span className="benefit-number">01</span>
              <h3>Find your books</h3>
              <p>
                Browse textbooks and search for books by title,
                author, or course code.
              </p>
            </article>

            <article className="welcome-benefit">
              <span className="benefit-number">02</span>
              <h3>Explore course lists</h3>
              <p>
                Check the recommended reading materials for
                your subjects and courses.
              </p>
            </article>

            <article className="welcome-benefit">
              <span className="benefit-number">03</span>
              <h3>Manage your orders</h3>
              <p>
                Keep track of your shopping cart, checkout,
                and order history.
              </p>
            </article>
          </div>
        </section>

        <footer className="welcome-footer">
          © Campus Books · Your campus bookstore
        </footer>
      </main>
    </div>
  );
}