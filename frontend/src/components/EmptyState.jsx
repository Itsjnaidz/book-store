import { Link } from "react-router-dom";

// Friendly illustration + message + optional call to action.
export default function EmptyState({ icon = "📚", title, text, actionLabel, actionTo }) {
  return (
    <div className="empty-state">
      <div className="empty-illustration" aria-hidden="true">{icon}</div>
      <h2>{title}</h2>
      {text && <p className="muted">{text}</p>}
      {actionTo && <Link to={actionTo} className="btn btn-primary">{actionLabel}</Link>}
    </div>
  );
}
