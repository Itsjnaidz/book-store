import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./Icons.jsx";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Slide-up sheet/drawer. Closes on Escape or backdrop tap; locks body scroll while open.
// Accessibility: focus moves into the sheet when it opens, Tab stays inside it, and focus
// returns to the control that opened it when it closes.
export default function BottomSheet({ open, title, onClose, children }) {
  const titleId = useId();
  const sheetRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose; // always call the latest handler without re-running the effect

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus the first form control (not the close button) so keyboard/screen-reader users land in the content.
    const sheet = sheetRef.current;
    const first = sheet && (sheet.querySelector(".sheet-body input, .sheet-body select, .sheet-body textarea") || sheet.querySelector(FOCUSABLE));
    if (first) first.focus({ preventScroll: true });

    const onKey = (e) => {
      if (e.key === "Escape") { onCloseRef.current(); return; }
      if (e.key !== "Tab" || !sheet) return;
      const items = [...sheet.querySelectorAll(FOCUSABLE)];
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
    <div className="sheet-backdrop" onClick={() => onCloseRef.current()}>
      <section ref={sheetRef} className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => onCloseRef.current()}><CloseIcon /></button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
