import { useNavigate } from "react-router-dom";
import { BackIcon } from "./Icons.jsx";

export default function PageHeader({ title, back = false, action }) {
  const navigate = useNavigate();
  return (
    <div className="page-header">
      {back && <button type="button" className="icon-btn" aria-label="Go back" onClick={() => navigate(-1)}><BackIcon /></button>}
      <h1>{title}</h1>
      {action}
    </div>
  );
}
