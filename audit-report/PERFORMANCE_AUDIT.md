# PERFORMANCE AUDIT — YAZHGO TAXI

## 1. Asset & Bundle Inventory (Observed Sizes)
- **HTML:** `public/index.html` = `45.8 KB`
- **CSS:** `public/style.css` = `43.3 KB`
- **JavaScript (Active):** `public/script.js` (`21.6 KB`) + `public/shared/vehicles.js` (`3.0 KB`) + `public/env-config.js` (`0.1 KB`) = **`24.7 KB` total** (plus Lucide CDN).
- **Tamil Nadu Map:** `public/images/tamil-nadu-route-map.svg` (`491.9 KB`, self-contained with Base64 thumbnails), `public/images/tamil-nadu-route-map.png` (`447.4 KB` fallback).
- **Unused Legacy Bloat in `public/`:** `public/models/*.glb` (`~5.37 MB`) + `public/js/*.js` (`~726 KB`) = **`~6.1 MB` dead files**.

---

## 2. Performance Bottlenecks
1. **Uncompressed Destination Posters (`public/images/place-*.jpg`):** 8 files ranging from `427 KB` to `601 KB` (`~4.2 MB` combined). Converting to WebP at 600px width would cut mobile transfer by ~75% (`~1.0 MB` total).
2. **Large Vehicle Cutouts (`swift.png`: `451 KB`, unused `suv.png`: `991 KB`):** Converting `swift.png` and `ertiga.png` to WebP would reduce Fleet section weight from `~647 KB` to `~120 KB`.
3. **Render Free-Tier Cold Start:** Render free tier sleeps after 15 minutes of inactivity, causing 30–50s latency on the first `POST /api/bookings` request.
4. **Lucide External Script (`unpkg.com/lucide@latest`):** Unpinned `@latest` tag prevents immutable long-term browser caching and adds a render-blocking `<head>` script without `defer`.

---

## 3. Optimization Recommendations
1. Remove unused `public/models/` and `public/js/` (~6.1 MB).
2. Convert `place-*.jpg`, `swift.png`, `ertiga.png`, `hero-car.jpg`, and `outstation-road.jpg` to WebP.
3. Add `defer` to `<script src="https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js" defer></script>` (pin version).
4. Add a gentle "Waking up server..." loading state if `POST /api/bookings` takes > 5 seconds on Render cold start.
