import EmptyState from "../components/EmptyState.jsx";

export default function NotFound() {
  return <EmptyState icon="🧭" title="Page not found" text="That page doesn't exist or was moved." actionLabel="Go home" actionTo="/" />;
}
