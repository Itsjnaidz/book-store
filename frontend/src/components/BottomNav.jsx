import { NavLink } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { BookIcon, CartIcon, HomeIcon, SettingsIcon, SparkIcon, UserIcon } from "./Icons.jsx";

// Sticky bottom navigation (replaces a desktop top navbar). Items are >= 44px tall.
export default function BottomNav() {
  const { cart } = useCart();
  const { isAuthenticated, isAdmin } = useAuth();
  const link = ({ isActive }) => `nav-item ${isActive ? "active" : ""}`;
  return (
    <nav className={`bottom-nav ${isAdmin ? "has-admin" : ""}`} aria-label="Main navigation">
      <NavLink to="/store" end className={link}><HomeIcon /><span>Home</span></NavLink>
      <NavLink to="/products" className={link}><BookIcon /><span>Books</span></NavLink>
      <NavLink to="/ai-assistant" className={link}><SparkIcon /><span>AI</span></NavLink>
      <NavLink to="/cart" className={link} aria-label={`Cart, ${cart.itemCount} items`}>
        <span className="nav-icon-wrap"><CartIcon />{cart.itemCount > 0 && <b className="nav-badge">{cart.itemCount > 99 ? "99+" : cart.itemCount}</b>}</span>
        <span>Cart</span>
      </NavLink>
      {isAdmin && <NavLink to="/admin" className={link}><SettingsIcon /><span>Admin</span></NavLink>}
      <NavLink to={isAuthenticated ? "/account" : "/login"} className={link}><UserIcon /><span>{isAuthenticated ? "Account" : "Login"}</span></NavLink>
    </nav>
  );
}
