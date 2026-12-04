import { Component } from "react";

// Last line of defence: if a component throws while rendering, show a friendly recovery screen
// instead of a blank page. (Error boundaries must be class components.)
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("UI crashed:", error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash" role="alert">
        <div className="empty-illustration" aria-hidden="true">🛠️</div>
        <h1>Something went wrong</h1>
        <p className="muted">The page hit an unexpected problem. Your cart and account are safe.</p>
        <div className="row-2">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
          <button type="button" className="btn btn-outline" onClick={() => { window.location.href = "/"; }}>Go home</button>
        </div>
      </div>
    );
  }
}
