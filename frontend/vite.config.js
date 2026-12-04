import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Workbox rules: precache the app shell, cache GET catalog data + images at runtime,
// and NEVER cache mutations, /auth, /orders, /cart, /ai, /coupons, /admin or /webhooks.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/*.png", "offline.html"],
      manifest: {
        name: "Campus Books - Book Store",
        short_name: "CampusBooks",
        description: "Mobile-first campus bookstore: browse, order and pay for your textbooks.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        theme_color: "#0f1a33",
        background_color: "#f4f6fa",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api/, /^\/payment\/.*\.html$/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Catalog (GET only): fresh when online, cached copy when offline
            urlPattern: ({ url, request }) =>
              request.method === "GET" &&
              /\/api\/v1\/(products|categories|course-lists)(\/|$|\?)/.test(url.pathname + url.search) &&
              !/\/admin\//.test(url.pathname),
            handler: "NetworkFirst",
            method: "GET",
            options: {
              cacheName: "api-catalog",
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === "image",
            handler: "CacheFirst",
            options: {
              cacheName: "book-images",
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: { port: 5173 },
});
