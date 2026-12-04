import { useEffect, useId, useRef } from "react";

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled])";

// Accessible confirmation modal that replaces window.confirm().
//   tone="danger" styles the confirm button red. `children` can hold extra explanation or a second
//   action (e.g. "Deactivate instead"). Escape / backdrop = cancel. Focus starts on Cancel so a
//   stray Enter key never confirms a destructive action, and returns to the opener afterwards.
export default function ConfirmDialog({
  open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel",
  tone = "default", busy = false, onConfirm, onCancel, hideConfirm = false, children,
}) {
  const titleId = useId();
  const descId = useId();
  const boxRef = useRef(null);
  const cancelRef = useRef(null);
  const cancelFn = useRef(onCancel);
  cancelFn.current = onCancel;

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (cancelRef.current) cancelRef.current.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") { cancelFn.current(); return; }
      if (e.key !== "Tab" || !boxRef.current) return;
      const items = [...boxRef.current.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const a = items[0];
      const z = items[items.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (opener && typeof opener.focus === "function" && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={() => cancelFn.current()}>
      <div ref={boxRef} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId} onClick={(e) => e.stopPropagation()}>
        <h2 id={titleId}>{title}</h2>
        <div id={descId} className="dialog-text">{message}</div>
        {children}
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          {!hideConfirm && (
            <button type="button" className={`btn ${tone === "danger" ? "btn-danger-solid" : "btn-primary"}`} onClick={onConfirm} disabled={busy}>
              {busy ? "Please wait…" : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
