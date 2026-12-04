import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import SkeletonLoader from "./SkeletonLoader.jsx";

// Protected customer/admin routes. 401 -> /login (remembering where to return); 403 notice for non-admins.
export default function ProtectedRoute({ adminOnly = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <SkeletonLoader variant="list" count={3} />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (adminOnly && !isAdmin) {
    return (
      <div className="alert alert-error" role="alert">
        <h2>403 · Not allowed</h2>
        <p>You don't have permission to view the admin area.</p>
      </div>
    );
  }
  return <Outlet />;
}
