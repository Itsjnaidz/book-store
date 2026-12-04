export default function Pagination({ meta, onPage }) {
  if (!meta) return null;
  const pages = Math.max(Math.ceil(meta.total / meta.limit), 1);
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" className="btn btn-outline" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
      <span>Page {meta.page} of {pages}</span>
      <button type="button" className="btn btn-outline" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </nav>
  );
}
