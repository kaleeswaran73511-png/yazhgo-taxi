# Remaining Issues & External Dependencies

## 1. Blocked on External Credentials / Deployment (Not Locally Testable)
1. **Render `DATABASE_URL` Not Configured (`https://yazhgo-taxi.onrender.com/api/health` -> HTTP 503)**
   - **Status**: Blocked until a PostgreSQL connection string (`DATABASE_URL`) is added in Render Environment Variables.
   - **Impact**: Live booking persistence (`POST /api/bookings`) on Render returns `503` until `DATABASE_URL` is configured.
2. **Render `ALLOWED_ORIGIN` Not Yet Deployed**
   - **Status**: Fixed in local `server.js`, pending user approval to push/deploy to Render.
   - **Impact**: Live Render still returns an empty `Access-Control-Allow-Origin` header until deployed and `ALLOWED_ORIGIN` is configured.
3. **Vercel Production Redeployment**
   - **Status**: Pending user approval to deploy updated `public/` assets (`favicon.ico`, `robots.txt`, `sitemap.xml`, `.webp` images, updated `index.html` & `script.js`).

## 2. Optional Future Enhancements
- Automated browser E2E testing (Playwright/Cypress) for mobile/desktop visual regression once live DB and Render deployment are active.
- Adding `ADMIN_PASSWORD_HASH` and `ADMIN_SESSION_SECRET` on Render if admin API access (`/api/admin/bookings`) is enabled later.
