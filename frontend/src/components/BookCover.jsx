import { useState } from "react";

const CLOTHS = [["#1a3a8a", "#0f1a33"], ["#0f5c4d", "#0b2b26"], ["#8a2a1e", "#3a1410"], ["#4a2f8a", "#1d1238"], ["#1f5f7a", "#0d2a38"], ["#6b4f12", "#2b2008"], ["#3a4560", "#161c2b"], ["#8a1f4a", "#33101f"]];

// Real image when the book has imageUrl; otherwise a generated "cloth-bound" cover (no external assets).
export default function BookCover({ book, className = "" }) {
  const [broken, setBroken] = useState(false);
  const title = book.title || "Book";
  const seed = [...title].reduce((s, c) => s + c.charCodeAt(0), 0);
  if (book.imageUrl && !broken) {
    return (
      <img className={`cover cover-img ${className}`} src={book.imageUrl} alt={`Cover of ${title}`}
        width="300" height="400" loading="lazy" decoding="async" onError={() => setBroken(true)} />
    );
  }
  const [a, b] = CLOTHS[seed % CLOTHS.length];
  return (
    <div className={`cover cover-gen ${className}`} style={{ background: `linear-gradient(160deg, ${a}, ${b})` }}
      role="img" aria-label={`Cover of ${title}`}>
      <span className="cover-code">{book.courseCode || ""}</span>
      <span className="cover-title">{title}</span>
      <span className="cover-author">{(book.author || "").split(",")[0]}</span>
    </div>
  );
}
