import { friendlyMessage } from "../utils/errors.js";

// Shows an ApiError (mapped from the backend error code) with an optional retry button.
export default function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      <p>{friendlyMessage(error)}</p>
      {error.requestId && <small className="muted">Ref: {error.requestId}</small>}
      {onRetry && <button type="button" className="btn btn-small btn-outline" onClick={onRetry}>Try again</button>}
    </div>
  );
}
