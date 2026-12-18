import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

interface ErrorBoundaryState {
  error: Error | null;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Shaadi Seating Solver render error:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: "2rem", fontFamily: "system-ui, sans-serif", color: "#6B1D2F" }}>
          <h1>Unable to render Shaadi Seating Solver</h1>
          <pre style={{ whiteSpace: "pre-wrap", color: "#B91C1C" }}>
            {this.state.error.message}
          </pre>
          {this.state.error.stack && (
            <pre
              style={{
                whiteSpace: "pre-wrap",
                marginTop: "0.75rem",
                fontSize: "0.75rem",
                lineHeight: 1.45,
                color: "#6B7280",
              }}
            >
              {this.state.error.stack}
            </pre>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <RootErrorBoundary>
        <App />
      </RootErrorBoundary>
    </StrictMode>
  );
}
