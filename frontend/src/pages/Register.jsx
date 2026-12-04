import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { useNetwork } from "../context/NetworkStatusContext.jsx";
import FormField from "../components/FormField.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import { validateRegister } from "../utils/validators.js";
import { fieldErrors } from "../utils/errors.js";

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const { online } = useNetwork();
  const navigate = useNavigate();
  const from = useLocation().state?.from || "/";
  useDocumentTitle("Create account");
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && !busy) return <Navigate to={from} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = validateRegister(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setError(null);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err);
      setErrors(fieldErrors(err));
      setBusy(false);
    }
  };

  return (
    <section className="auth-card">
      <h1>Create account</h1>
      <form onSubmit={submit} noValidate className="stack">
        <FormField label="Full name" autoComplete="name" value={form.name} onChange={set("name")} error={errors.name} />
        <FormField label="Email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set("email")} error={errors.email} />
        <FormField label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} hint="At least 8 characters" />
        <FormField label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} error={errors.confirm} />
        <ErrorAlert error={error} />
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || !online}>
          {!online ? "Offline: sign-up unavailable" : busy ? "Creating…" : "Sign up"}
        </button>
      </form>
      <p className="center muted">Already registered? <Link to="/login" state={{ from }}>Log in</Link></p>
    </section>
  );
}
