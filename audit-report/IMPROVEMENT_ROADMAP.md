# IMPROVEMENT ROADMAP — YAZHGO TAXI

## Stage 1 — Critical Fixes (Unblock Production)
1. **Configure Render `DATABASE_URL` & `DATABASE_SSL=true` (BUG-001):** Connect Supabase/Neon/Render PostgreSQL so `/api/health` returns `200` and `POST /api/bookings` persists enquiries. *(Complexity: Low — Dashboard config)*
2. **Configure Render `ALLOWED_ORIGIN` (BUG-002):** Set `ALLOWED_ORIGIN=https://yazhgo-taxi.vercel.app,https://kaleeswaran73511-png.github.io` so Vercel frontend calls succeed. *(Complexity: Low — Dashboard config)*
3. **Fix Mobile Phone Normalization (`BUG-003`):** Strip `+91`, spaces, and hyphens on `input`/`blur` before HTML5 validation runs. *(Complexity: Low)*
4. **Enforce Passenger Capacity vs Vehicle Validation (`BUG-004`):** Warn/prevent selecting 5–7 passengers with a 4-seater Sedan. *(Complexity: Low)*

## Stage 2 — Professional Improvements (Polish, Speed & SEO)
5. **Remove Dead Placeholder Links & Video Placeholder (`BUG-005`, `BUG-006`):** Clean up `href="#"` social/legal links, replace `Tariff Policy` with an Enquiry/Privacy modal, and remove or replace the static "coming soon" video modal. *(Complexity: Low)*
6. **Remove ~6.1 MB Unused 3D Assets (`BUG-007`):** Delete unused `models/`, `js/`, `public/models/`, `public/js/`, `bookings.json`. *(Complexity: Low)*
7. **Optimize Large Images to WebP (`BUG-010`):** Compress `place-*.jpg`, `swift.png`, and `hero-car.jpg` to WebP, and remove unused `suv.png` (991 KB). *(Complexity: Low)*
8. **Add Favicon, `robots.txt`, `sitemap.xml` & Pin Lucide Version (`BUG-009`):** Eliminate `/favicon.ico` 404s and improve search indexing. *(Complexity: Low)*
9. **Add Cold-Start Feedback & Clear-Form Button:** Show a helpful status if Render free tier takes > 5s to wake up, and add a "New Enquiry" reset button. *(Complexity: Low)*

## Stage 3 — Advanced Future Features (Optional)
10. **Enquiry Reference Lookup / Status Page:** Allow customers to look up their booking status (`Pending` / `Confirmed`) using Reference ID + Phone (rate-limited). *(Complexity: Medium)*
11. **Automated Build Sync Script:** Sync `public/` to root or switch GitHub Pages to GitHub Actions from `public/` to eliminate duplicate file drift (`BUG-008`). *(Complexity: Low)*
12. **Secure Operations Dashboard (If Desired Later):** Re-introduce an authenticated internal dashboard (`Pending` -> `Confirmed` -> `Completed`) backed by PostgreSQL. *(Complexity: Medium)*
