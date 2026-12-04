# Campus Books: Mobile-First PWA Frontend (ITE101 Final Project)

React (Vite) client for the Book Store Express API (`/api/v1`). Contains **no backend code and no secrets**; all data goes through `src/api/`.

## Setup
```bash
npm install
cp .env.example .env        # set VITE_API_BASE_URL (default http://localhost:5000/api/v1)
npm run dev                 # http://localhost:5173  (backend must run on :5000)
npm run build && npm run preview   # test the PWA / service worker (SW only works in build)
```
Backend: set `FRONTEND_URL` to this app's URL (CORS + PayMongo return URLs: `/payment/success`, `/payment/cancelled`). `http://localhost:5173` is already allowed.
Seed users (backend `npm run seed`): `admin@campusbooks.test` (admin), `maria@campusbooks.test` (customer) - use the seed password from your backend setup.

## Features → Rubric
| Area | Where |
|---|---|
| Semantic HTML + CSS variables, Flexbox/Grid | `components/Layout.jsx`, `index.css` |
| Components, props, useState (stepper, bottom sheet, filters) | `components/*` |
| useEffect + AbortController, online/offline events | `hooks/useFetch.js`, `hooks/useOnlineStatus.js` |
| Conditional rendering, skeletons, empty states, error codes, keyed lists | `SkeletonLoader`, `EmptyState`, `ErrorAlert`, `utils/errors.js` |
| Context: Auth, Cart (optimistic + synced), Network | `context/*` |
| Controlled forms + validation | Login, Register, Checkout, AI, Catalog filters |
| Routing: all required routes, protected, 404 | `App.jsx`, `ProtectedRoute.jsx` |
| Idempotent checkout, server-verified payment return | `pages/Checkout.jsx`, `pages/PaymentReturn.jsx` |
| Grounded AI UI ("AI-Assisted", 503 fallback, 300-char limit, no dangerouslySetInnerHTML) | `pages/AiAssistant.jsx` |
| PWA: manifest, Workbox precache + runtime caching (catalog NetworkFirst, images CacheFirst, no mutations/auth/orders cached) | `vite.config.js` |
| Offline banner + disabled network actions | `OfflineBanner`, Cart/Checkout/AI/Login |
| Admin console: full CRUD for books, categories and coupons; audited stock changes + stock log; order status updates (legal transitions only); dashboard | `pages/admin/*` |
| Accessibility: skip link, focus-managed dialogs/sheets, per-page titles, error boundary | `components/ConfirmDialog.jsx`, `BottomSheet.jsx`, `ErrorBoundary.jsx`, `hooks/useDocumentTitle.js` |
| PWA install button | `hooks/useInstallPrompt.js`, `pages/Account.jsx` |

Responsive: phone (bottom nav), tablet (3-column grid) and desktop (top menu, 4-column grid).

Guests can browse and keep a local cart; it is merged into the server cart on login. The server always recalculates totals, stock and order status.

## Deploy (Vercel or Netlify)
Set env var `VITE_API_BASE_URL` to your deployed backend `/api/v1`. SPA rewrites are included (`vercel.json`, `netlify.toml`). Then set the backend `FRONTEND_URL` to the deployed URL.

## Viewports tested (fill in after testing)
- [ ] 360×800  - [ ] 390×844  - [ ] 412×915  - [ ] 800×600

## Lighthouse (Mobile) on live URL (add screenshot/PDF)
Performance ≥75 · Accessibility ≥85 · Best Practices ≥85 · SEO ≥80 · PWA installable
