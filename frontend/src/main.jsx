import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { registerSW } from "virtual:pwa-register"; // service worker (vite-plugin-pwa / Workbox)
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { NetworkStatusProvider } from "./context/NetworkStatusContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import "./index.css";

registerSW({ immediate: true });

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <NetworkStatusProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <ErrorBoundary><App /></ErrorBoundary>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </NetworkStatusProvider>
    </BrowserRouter>
  </StrictMode>
);
