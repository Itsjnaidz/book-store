import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import useDebounce from "../hooks/useDebounce.js";
import useAddToCart from "../hooks/useAddToCart.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { booksApi, categoriesApi } from "../api/endpoints.js";
import ProductCard from "../components/ProductCard.jsx";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import EmptyState from "../components/EmptyState.jsx";
import BottomSheet from "../components/BottomSheet.jsx";
import Pagination from "../components/Pagination.jsx";
import { FilterIcon, SearchIcon } from "../components/Icons.jsx";
import { idOf } from "../utils/currency.js";
import { useNetwork } from "../context/NetworkStatusContext.jsx";

const SORTS = [
  ["newest", "Newest"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
];

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const { online } = useNetwork();
  useDocumentTitle("Books");
  const { add, addingId } = useAddToCart();
  const [text, setText] = useState(params.get("search") || "");
  const search = useDebounce(text.trim(), 400);
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState({ category: "", sort: "newest", minPrice: "", maxPrice: "" });

  const category = params.get("category") || "";
  const sort = params.get("sort") || "newest";
  const minPrice = params.get("minPrice") || "";
  const maxPrice = params.get("maxPrice") || "";
  const page = Number(params.get("page")) || 1;
  const courseCode = params.get("courseCode") || "";

  // keep the URL (deep link) in sync with the debounced search text
  useEffect(() => {
    setParams((p) => {
      const next = new URLSearchParams(p);
      search ? next.set("search", search) : next.delete("search");
      if ((p.get("search") || "") !== search) next.delete("page");
      return next;
    }, { replace: true });
  }, [search, setParams]);

  const cats = useFetch((s) => categoriesApi.list(s), []);
  const urlSearch = params.get("search") || "";
  const { data, meta, loading, error, reload } = useFetch(
    (s) => booksApi.list({
      search: urlSearch, category, sort, page, limit: 12, courseCode,
      minPrice: minPrice ? Math.round(Number(minPrice) * 100) : "",
      maxPrice: maxPrice ? Math.round(Number(maxPrice) * 100) : "",
    }, s),
    [urlSearch, category, sort, minPrice, maxPrice, page, courseCode]
  );

  const openSheet = () => { setDraft({ category, sort, minPrice, maxPrice }); setSheet(true); };
  const applyFilters = (e) => {
    e.preventDefault();
    setParams((p) => {
      const next = new URLSearchParams(p);
      Object.entries(draft).forEach(([k, v]) => (v && !(k === "sort" && v === "newest") ? next.set(k, v) : next.delete(k)));
      next.delete("page");
      return next;
    });
    setSheet(false);
  };
  const clearFilters = () => {
    setText("");
    setParams({});
    setSheet(false);
  };
  const setPage = (n) => setParams((p) => { const next = new URLSearchParams(p); next.set("page", n); return next; });
  const removeParams = (...keys) => setParams((p) => { const next = new URLSearchParams(p); keys.forEach((k) => next.delete(k)); next.delete("page"); return next; });
  const activeFilters = [category, minPrice, maxPrice].filter(Boolean).length + (sort !== "newest" ? 1 : 0);

  const filterForm = (pre) => (
    <form onSubmit={applyFilters} className="stack">
          <div className="field">
            <label htmlFor={`${pre}-cat`}>Category</label>
            <select id={`${pre}-cat`} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              <option value="">All categories</option>
              {(cats.data || []).map((c) => <option key={idOf(c)} value={idOf(c)}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${pre}-sort`}>Sort by</label>
            <select id={`${pre}-sort`} value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value })}>
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="row-2">
            <div className="field">
              <label htmlFor={`${pre}-min`}>Min price (₱)</label>
              <input id={`${pre}-min`} type="number" min="0" inputMode="numeric" value={draft.minPrice}
                onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`${pre}-max`}>Max price (₱)</label>
              <input id={`${pre}-max`} type="number" min="0" inputMode="numeric" value={draft.maxPrice}
                onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })} />
            </div>
          </div>
          <div className="row-2">
            <button type="button" className="btn btn-outline" onClick={clearFilters}>Clear all</button>
            <button type="submit" className="btn btn-primary">Apply</button>
          </div>
        </form>
  );

  return (
    <>
      <h1>Books{courseCode ? ` for ${courseCode}` : ""}</h1>
      <div className="toolbar">
        <div className="search-bar">
          <label htmlFor="cat-search" className="sr-only">Search books or authors</label>
          <input id="cat-search" type="search" placeholder="Search title or author" value={text} maxLength={100}
            onChange={(e) => setText(e.target.value)} />
          <span className="search-icon"><SearchIcon /></span>
        </div>
        <button type="button" className="btn btn-outline filter-btn" onClick={openSheet} aria-label="Open filters">
          <FilterIcon width={20} height={20} /> Filter{activeFilters ? ` (${activeFilters})` : ""}
        </button>
      </div>

      {(category || minPrice || maxPrice || sort !== "newest" || courseCode) && (
        <div className="result-bar" aria-label="Active filters">
          {category && <button type="button" className="chip chip-remove" onClick={() => removeParams("category")}>{(cats.data || []).find((c) => idOf(c) === category)?.name || "Category"} ✕<span className="sr-only"> remove filter</span></button>}
          {courseCode && <button type="button" className="chip chip-remove" onClick={() => removeParams("courseCode")}>{courseCode} ✕<span className="sr-only"> remove filter</span></button>}
          {(minPrice || maxPrice) && <button type="button" className="chip chip-remove" onClick={() => removeParams("minPrice", "maxPrice")}>₱{minPrice || 0} – {maxPrice ? `₱${maxPrice}` : "any"} ✕<span className="sr-only"> remove filter</span></button>}
          {sort !== "newest" && <button type="button" className="chip chip-remove" onClick={() => removeParams("sort")}>{(SORTS.find(([v]) => v === sort) || [])[1] || sort} ✕<span className="sr-only"> remove filter</span></button>}
        </div>
      )}
      {meta && !loading && !error && <p className="list-count" role="status">{meta.total} book{meta.total === 1 ? "" : "s"} found</p>}

      <div className="catalog-layout">
        <aside className="filters-aside" aria-label="Filters"><h2>Filter &amp; sort</h2>{filterForm("side")}</aside>
        <div className="catalog-main stack">
      {loading && <SkeletonLoader count={6} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data && data.length === 0 && (
        <EmptyState icon="🔍" title="No books found" text="Try a different search or clear your filters." />
      )}
      <div className="grid-2">
        {!loading && (data || []).map((b) => (
          <ProductCard key={idOf(b)} book={b} onAdd={add} adding={addingId === idOf(b)} offline={!online} />
        ))}
      </div>
      <Pagination meta={meta} onPage={setPage} />
        </div>
      </div>

      <BottomSheet open={sheet} title="Filter & sort" onClose={() => setSheet(false)}>
        {filterForm("sheet")}
      </BottomSheet>
    </>
  );
}
