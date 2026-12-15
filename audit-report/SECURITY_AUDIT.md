# SECURITY AUDIT — YAZHGO TAXI

## Summary
- **Dependency Vulnerabilities (`npm audit --omit=dev`):** `0 vulnerabilities` found across 83 packages.
- **Frontend Secret Exposure:** **Clean.** No database URLs, admin hashes, or private keys exist in `public/` or `shared/`.

---

## Findings by Severity

### [HIGH] SEC-001 — Missing Production `ALLOWED_ORIGIN` on Render
- **Location:** `server.js:35-62` + Render Environment
- **Evidence:** Live check with `Origin: https://yazhgo-taxi.vercel.app` returned no `Access-Control-Allow-Origin` header.
- **Impact:** Production frontend cannot communicate with backend; misconfiguring `ALLOWED_ORIGIN=*` later would allow arbitrary third-party origins.
- **Mitigation:** Explicitly set `ALLOWED_ORIGIN=https://yazhgo-taxi.vercel.app,https://kaleeswaran73511-png.github.io` in Render.

### [MEDIUM] SEC-002 — Unused `/api/admin/*` Surface Area Active in `server.js`
- **Location:** `server.js:244-312`, `auth.js`
- **Details:** Routes are properly protected by `scrypt` password hashing, `timingSafeEqual`, `12h` HMAC-SHA256 tokens, and `loginLimiter` (10 req / 15 min). However, since no Admin UI is currently deployed, leaving `ADMIN_PASSWORD_HASH` unset returns `503` on `/api/admin/login` (safe), whereas any future `NODE_ENV !== 'production'` fallback to plain `ADMIN_PASSWORD` (`auth.js:46`) should be avoided in production.
- **Mitigation:** Ensure `NODE_ENV=production` is always set on Render and only enable `/api/admin/*` when intentionally deploying an admin interface.

### [LOW] SEC-003 — Client-Side Rate Limiter Is In-Memory (Single Instance)
- **Location:** `server.js:65-97` (`bookingLimiter`: 15 req / 15 min)
- **Details:** In-memory `Map` resets on Render sleep/restart. Sufficient for single-instance hobby hosting; upgrade to Redis-backed store if scaling horizontally.

### [LOW] SEC-004 — Missing Content-Security-Policy (CSP) Header
- **Location:** `vercel.json:7-16`, `server.js:24-30`
- **Details:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy` are present, but a `Content-Security-Policy` header is not configured.
- **Mitigation:** Add a CSP header permitting `'self'`, `fonts.googleapis.com`, `fonts.gstatic.com`, `unpkg.com` (Lucide), and `https://yazhgo-taxi.onrender.com`.

### [PASS] Verified Controls
- **No Public Customer Data Leak:** Public `GET /api/bookings` was removed; customer phone numbers and names cannot be queried without authentication.
- **XSS & SQL Injection Protection:** All PostgreSQL queries in `db.js` use `$1..$n` parameterized bindings; frontend `escapeHtml()` sanitizes dynamic toast/modal strings.
- **Payload Size Limit:** `express.json({ limit: '50kb' })` prevents oversized JSON DoS payloads.
