import { useId } from "react";

// Labelled controlled input with inline error text (explicit <label> for accessibility).
export default function FormField({ label, error, as = "input", hint, ...props }) {
  const id = useId();
  const Tag = as;
  return (
    <div className={`field ${error ? "has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} {...props} />
      {hint && !error && <small className="muted">{hint}</small>}
      {error && <small id={`${id}-err`} className="field-error" role="alert">{error}</small>}
    </div>
  );
}
