import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/global.css";
import "./styles/ui.css";
import { installDebugApi } from "./debug/api";

const __params = new URLSearchParams(window.location.search);
if (import.meta.env.DEV || __params.has("qa") || __params.has("debug")) {
  installDebugApi();
}

class RootErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  componentDidCatch(error: Error): void {
    const root = document.documentElement;
    root.classList.add("has-error");
    console.error("[SUBMARINER] fatal render error", error);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div className="fatal">
          <p className="eyebrow">Submariner</p>
          <h1>The film could not start</h1>
          <p>
            This experience needs WebGL2. Please try a current version of Chrome, Edge, Safari or Firefox with hardware
            acceleration enabled.
          </p>
          <p className="fatal-detail">{this.state.error.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const container = document.getElementById("root");
if (!container) throw new Error("Root element missing");
ReactDOM.createRoot(container).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>,
);


