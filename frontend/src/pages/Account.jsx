import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import useInstallPrompt from "../hooks/useInstallPrompt.js";

export default function Account() {
  const { user, isAdmin, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  useDocumentTitle("My account");
  const { canInstall, install } = useInstallPrompt();
  const out = () => { logout(); navigate("/", { replace: true }); };
  return (
    <>
      <h1>My account</h1>
      <div className="card stack">
        <div className="avatar" aria-hidden="true">{(user?.name || "?").charAt(0).toUpperCase()}</div>
        <strong>{user?.name}</strong>
        <span className="muted">{user?.email}</span>
        <span className="chip">{isAdmin ? "Administrator" : "Customer"}</span>
      </div>
      {canInstall && (
        <div className="card install-card">
          <p><strong>Install Campus Books</strong><br /><span className="muted">Add it to your home screen for quick, full-screen access.</span></p>
          <button type="button" className="btn btn-primary btn-small" onClick={install}>Install</button>
        </div>
      )}
      <nav className="stack" aria-label="Account links">
        <Link to="/orders" className="card row-card">My orders <span aria-hidden="true">›</span></Link>
        <Link to="/cart" className="card row-card">My cart ({cart.itemCount}) <span aria-hidden="true">›</span></Link>
        <Link to="/course-lists" className="card row-card">Course reading lists <span aria-hidden="true">›</span></Link>
        {isAdmin && <Link to="/admin" className="card row-card">Admin console <span aria-hidden="true">›</span></Link>}
      </nav>
      <button type="button" className="btn btn-outline btn-block" onClick={out}>Log out</button>
    </>
  );
}
