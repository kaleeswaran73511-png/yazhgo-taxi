# YazhGo Taxi — Production Booking Platform

A full-stack taxi booking platform featuring a responsive luxury UI, shared central fare engine, PostgreSQL persistence (Supabase/Neon), secure Admin Operations Dashboard, Telegram Bot dispatch alerts, and WhatsApp booking handoff.

---

## 1. Official Tariff Structure

| Category | Vehicle Models | One-Way Rate | Round-Trip Rate | Round-Trip Minimum |
| :--- | :--- | :---: | :---: | :---: |
| **Sedan** | Toyota Etios, Maruti Swift | ₹15 / km | ₹14 / km | 250 km (₹3,500 min) |
| **SUV** | Toyota Innova, Mahindra Xylo, Mahindra Marazzo, Maruti Ertiga | ₹20 / km | ₹19 / km | 250 km (₹4,750 min) |
| **Innova Crysta** | Toyota Innova Crysta | ₹24 / km | ₹23 / km | 250 km (₹5,750 min) |

- **One-way formula:** `Total Fare = Distance × One-way rate` (no 250 km minimum).
- **Round-trip formula:** `Billable km = max(Actual Round-Trip Distance, 250)`, `Total Fare = Billable km × Round-trip rate`.
- **Single source of truth:** [`shared/pricing.js`](shared/pricing.js) is shared by both the frontend (`script.js`) and backend (`server.js`). The backend always recalculates and verifies every booking fare independently.

---

## 2. Project Architecture

- **Frontend (`public/`):** Static HTML/CSS/JS deployable to **Vercel** (or served directly by Express in local dev). Uses `scripts/build-frontend.js` to inject `VITE_API_BASE_URL` into `public/env-config.js` at build time.
- **Backend (`server.js`, `db.js`, `auth.js`):** Node.js + Express API deployable to **Render**.
- **Database (`schema.sql`):** Persistent **PostgreSQL** (Supabase / Neon / Render PostgreSQL).

---

## 3. Database Setup (Supabase / Neon / PostgreSQL)

1. Create a free PostgreSQL database on [Supabase](https://supabase.com) or [Neon](https://neon.tech).
2. Copy the PostgreSQL connection string (`DATABASE_URL`).
3. Run [`schema.sql`](schema.sql) in the SQL Editor (the backend also runs `CREATE TABLE IF NOT EXISTS` automatically on startup).

---

## 4. Local Development Setup

```bash
npm install
cp .env.example .env
```

1. Generate a secure admin password hash:
   ```bash
   npm run hash-password -- "YourStrongPassword123!"
   ```
2. Fill in `.env` with `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID`.
3. Run tests and start the server:
   ```bash
   npm test
   npm start
   ```
4. Open `http://localhost:3000` (main site) and `http://localhost:3000/admin` (Admin Dashboard).

---

## 5. Deploying Backend to Render

1. Push this repository to GitHub.
2. In Render, create a **New Web Service** connected to the repo:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add Environment Variables in Render:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-supabase-or-neon-url>`
   - `DATABASE_SSL=true`
   - `ALLOWED_ORIGIN=https://your-vercel-domain.vercel.app`
   - `ADMIN_USERNAME=admin`
   - `ADMIN_PASSWORD_HASH=<output-from-npm-run-hash-password>`
   - `ADMIN_SESSION_SECRET=<64-char-random-string>`
   - `TELEGRAM_BOT_TOKEN=<your-bot-token>`
   - `TELEGRAM_CHAT_ID=<your-chat-id>`
   - `GOOGLE_MAPS_API_KEY=<optional>`
4. Verify `GET https://your-backend.onrender.com/api/health` returns `{"status":"ok","database":"connected"}`.

---

## 6. Deploying Frontend to Vercel

1. Import the GitHub repository in [Vercel](https://vercel.com).
2. Vercel automatically reads [`vercel.json`](vercel.json) (`buildCommand: npm run build:frontend`, `outputDirectory: public`).
3. Add Environment Variables in Vercel Project Settings:
   - `VITE_API_BASE_URL=https://your-backend.onrender.com`
   - `VITE_WHATSAPP_NUMBER=919489038346`
4. Deploy! Copy your Vercel URL and add it to `ALLOWED_ORIGIN` in Render.

---

## 7. API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Database & Telegram configuration health check |
| `GET` | `/api/pricing` | Public | Official vehicle rates & round-trip minimum |
| `POST` | `/api/distance` | Public | Optional Google Maps distance lookup |
| `POST` | `/api/bookings` | Public (Rate-limited) | Validates, calculates fare, saves to PostgreSQL, alerts Telegram |
| `POST` | `/api/admin/login` | Public (Rate-limited) | Verifies admin credentials & issues HMAC token |
| `GET` | `/api/admin/bookings` | Admin Bearer Token | Search/filter bookings & view KPI stats |
| `PATCH` | `/api/admin/bookings/:id` | Admin Bearer Token | Update booking status (`Pending`/`Confirmed`/`Completed`/`Cancelled`) |
| `DELETE` | `/api/admin/bookings/:id` | Admin Bearer Token | Delete a booking record |

---

## 8. Tamil Nadu 38-District Route Network Map (Vercel-Safe Static SVG)

The Route Network map is pre-generated as a **100% self-contained static SVG and high-resolution PNG** inside `public/images/`:
- `public/images/tamil-nadu-route-map.svg` (all 38 Tamil Nadu districts, 16 geolocated destinations, 12 illustrative schematic route connections, and embedded Base64 WebP destination callout thumbnails)
- `public/images/tamil-nadu-route-map.png` (high-resolution PNG fallback)
- `public/images/destinations/*.webp` (16 optimized local destination thumbnails)

Because it has **zero runtime GeoJSON fetches, zero external tile servers, and zero Leaflet dependencies**, it renders reliably on **Vercel**, **Render**, **GitHub Pages**, and offline/local dev.

- **Geographic Data Source & Attribution:** District boundaries sourced from `datta07/INDIAN-SHAPEFILES` (`STATES/TAMIL NADU/TAMIL NADU_DISTRICTS.geojson`, 38 current districts), stored locally in `data/tamilnadu-districts.geojson`.
- **Regenerating the Map:**
  ```bash
  python scripts/generate_tn_map.py
  ```
