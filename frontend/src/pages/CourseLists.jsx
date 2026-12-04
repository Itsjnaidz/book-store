import { Link } from "react-router-dom";
import useFetch from "../hooks/useFetch.js";
import useDocumentTitle from "../hooks/useDocumentTitle.js";
import { courseListsApi } from "../api/endpoints.js";
import SkeletonLoader from "../components/SkeletonLoader.jsx";
import ErrorAlert from "../components/ErrorAlert.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { idOf } from "../utils/currency.js";

export default function CourseLists() {
  useDocumentTitle("Course lists");
  const { data, loading, error, reload } = useFetch((s) => courseListsApi.list(s), []);
  return (
    <>
      <h1>Course reading lists</h1>
      {loading && <SkeletonLoader variant="list" count={3} />}
      <ErrorAlert error={error} onRetry={reload} />
      {!loading && !error && data?.length === 0 && <EmptyState icon="📋" title="No course lists yet" />}
      <ul className="stack list-reset">
        {(data || []).map((l) => (
          <li key={idOf(l)}>
            <Link to={`/course-lists/${l.courseCode}`} className="card row-card">
              <div>
                <strong>{l.courseCode}: {l.courseTitle}</strong>
                <p className="muted">{l.term}{l.instructor ? ` · ${l.instructor}` : ""} · {l.itemCount} book(s)</p>
              </div>
              <span aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
