import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import FormField from "../components/FormField.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import { validateLogin } from "../utils/validators.js";
import { fieldErrors } from "../utils/errors.js";

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { online } = useNetwork();
  const navigate = useNavigate();
  const location = useLocation();
  useDocumentTitle("Log in");
  const from = location.state?.from || "/store";
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && !busy) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const v = validateLogin(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setError(null);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err);
      setErrors(fieldErrors(err));
      setBusy(false);
    }
  };

  return (
    <section className="auth-card">
      <h1>Welcome back</h1>
      <form onSubmit={submit} noValidate className="stack">
        <FormField label="Email" type="email" autoComplete="email" inputMode="email" value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        <FormField label="Password" type="password" autoComplete="current-password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
        <ErrorAlert error={error} />
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || !online}
          title={!online ? "Login needs an internet connection" : undefined}>
          {!online ? "Offline: login unavailable" : busy ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="center muted">New here? <Link to="/register" state={{ from }}>Create an account</Link></p>
    </section>
  );
}
