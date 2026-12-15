# TEST RESULTS — YAZHGO TAXI AUDIT

All tests below were executed safely and non-destructively on **2026-12-15**. No production booking data was created or modified.

| # | Check / Command | Scope | Result | Notes |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `npm test` (`node tests/enquiry-and-auth.test.js`) | Local unit tests (vehicles, zero-pricing, auth) | **PASSED** | All assertions passed (exit code 0). |
| 2 | `npm audit --omit=dev` | Production dependency security scan (83 pkgs) | **PASSED** | `found 0 vulnerabilities`. |
| 3 | `node -c server.js db.js auth.js script.js shared/vehicles.js` | JavaScript syntax verification | **PASSED** | Zero syntax errors. |
| 4 | `npm run build:frontend` | Vercel static build script | **PASSED** | `public/env-config.js` generated cleanly. |
| 5 | `GET https://yazhgo-taxi.vercel.app/` | Live Vercel frontend | **PASSED** | HTTP `200`, map & WhatsApp enquiry UI live. |
| 6 | `HEAD https://yazhgo-taxi.vercel.app/images/tamil-nadu-route-map.svg` | Live Vercel static SVG asset | **PASSED** | HTTP `200` (`491,901` bytes). |
| 7 | `GET https://kaleeswaran73511-png.github.io/yazhgo-taxi/` | Live GitHub Pages mirror | **PASSED** | HTTP `200`, WhatsApp enquiry UI live. |
| 8 | `GET https://yazhgo-taxi.onrender.com/api/vehicles` | Live Render API endpoint | **PASSED** | HTTP `200`, returns 3 official vehicles. |
| 9 | `GET https://yazhgo-taxi.onrender.com/api/health` | Live Render DB health check | **FAILED** | **HTTP `503`** (`DATABASE_URL` not configured/connected on Render). |
| 10 | `GET /api/health` with `Origin: https://yazhgo-taxi.vercel.app` | Live Render CORS check | **FAILED** | No `Access-Control-Allow-Origin` header returned. |
| 11 | `POST /api/bookings` end-to-end DB write | Production database booking creation | **BLOCKED** | Not executed (blocked by #9/`503` and non-destructive audit rule). |
