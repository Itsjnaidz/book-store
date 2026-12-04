import { useCallback, useEffect, useState } from "react";

// Runs fetcher(signal) whenever `deps` change. Aborts the in-flight request on cleanup.
// Returns { data, meta, loading, error, reload }.
export default function useFetch(fetcher, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    fetcher(controller.signal)
      .then(({ data, meta }) => setState({ data, meta, loading: false, error: null }))
      .catch((error) => {
        if (error.name === "AbortError") return;
        setState((s) => ({ ...s, loading: false, error }));
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);

  return { ...state, reload };
}
