import { NavLink, Outlet } from "react-router-dom";
import useDocumentTitle from "../../hooks/useDocumentTitle.js";

const TABS = [
  ["/admin", "Dashboard", true],
  ["/admin/books", "Books"],
  ["/admin/categories", "Categories"],
  ["/admin/coupons", "Coupons"],
  ["/admin/orders", "Orders"],
  ["/admin/stock-log", "Stock log"],
];

export default function AdminLayout() {
  useDocumentTitle("Admin");
  const link = ({ isActive }) => `chip ${isActive ? "chip-active" : ""}`;
  return (
    <>
      <div className="admin-head">
        <h1>Admin console</h1>
        <p className="muted">Manage books, categories, coupons, orders and stock.</p>
      </div>
      <nav className="chips scroll-x admin-tabs" aria-label="Admin sections">
        {TABS.map(([to, label, end]) => (
          <NavLink key={to} to={to} end={Boolean(end)} className={link}>{label}</NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
