import { useEffect } from "react";

const BASE = "Campus Books | Online Book Store";

// Sets a per-page <title> (screen readers announce it on navigation; browser tabs/history show it).
// Restores the default title when the page unmounts so pages that don't call it never show a stale one.
export default function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Campus Books` : BASE;
    return () => { document.title = BASE; };
  }, [title]);
}
