export function SkeletonCard() {
  return (
    <div className="card skeleton-card" aria-hidden="true">
      <div className="skeleton skeleton-cover" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line short" />
    </div>
  );
}

export default function SkeletonLoader({ count = 4, variant = "grid" }) {
  const items = Array.from({ length: count }, (_, i) => i);
  if (variant === "list") {
    return (
      <div className="stack" role="status" aria-label="Loading">
        {items.map((i) => <div key={i} className="skeleton skeleton-row" />)}
      </div>
    );
  }
  return (
    <div className="grid-2" role="status" aria-label="Loading books">
      {items.map((i) => <SkeletonCard key={i} />)}
    </div>
  );
}
