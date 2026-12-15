# YazhGo Taxi — Booking Enquiry & WhatsApp Platform

A full-stack taxi booking enquiry platform featuring a responsive luxury UI, PostgreSQL persistence (Supabase/Neon), direct WhatsApp fare discussion, and a self-contained 38-district Tamil Nadu route map.

---

## 1. Booking Workflow

1. Customers fill in their travel details (name, Indian mobile number, pickup, drop, date/time, journey type, vehicle preference, passengers, and optional requirements).
2. The Express backend validates all inputs and saves the enquiry to PostgreSQL (`POST /api/bookings`).
3. Customers receive a reference ID and click **Discuss Fare on WhatsApp** to open `https://wa.me/919489038346` with their prefilled trip details so the YazhGo team can confirm vehicle availability and finalize the fare directly.

---

## 2. Fleet Categories

| Category | Vehicle Models | Seating |
| :--- | :--- | :--- |
| **Sedan** | Toyota Etios, Maruti Swift | Up to 4 Passengers |
| **SUV** | Toyota Innova, Mahindra Xylo, Mahindra Marazzo, Maruti Ertiga | 6–7 Passengers |
| **Innova Crysta** | Toyota Innova Crysta | Up to 7 Passengers |

---

## 3. Database Setup (Supabase / Neon / PostgreSQL)

1. Create a PostgreSQL database on [Supabase](https://supabase.com) or [Neon](https://neon.tech).
2. Copy the connection string (`DATABASE_URL`).
3. Run [`schema.sql`](schema.sql) in the SQL Editor (the backend also runs `CREATE TABLE IF NOT EXISTS` and safe column migrations on startup).

---

## 4. Local Development & Testing

```bash
npm install
cp .env.example .env
npm test
npm start
```

---

## 5. Deployment (Vercel Frontend + Render Backend)

- **Render (Backend):** `Build Command: npm install`, `Start Command: npm start`. Set `NODE_ENV=production`, `DATABASE_URL`, `DATABASE_SSL=true`, and `ALLOWED_ORIGIN`.
- **Vercel (Frontend via `vercel.json`):** `framework: null`, `buildCommand: npm run build:frontend`, `outputDirectory: public`. Set `VITE_API_BASE_URL=https://yazhgo-taxi.onrender.com` and `VITE_WHATSAPP_NUMBER=919489038346`.

---

## 6. API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Database connectivity health check |
| `GET` | `/api/vehicles` | Public | Vehicle category metadata |
| `POST` | `/api/bookings` | Public (Rate-limited) | Validates & saves booking enquiry to PostgreSQL |

---

## 7. Tamil Nadu 38-District Route Network Map

- `public/images/tamil-nadu-route-map.svg` (all 38 districts, 16 geolocated destinations, 12 illustrative schematic route connections, and embedded Base64 WebP callouts).
- `public/images/tamil-nadu-route-map.png` (high-resolution PNG fallback).
- **Boundary Source:** `datta07/INDIAN-SHAPEFILES` (`data/tamilnadu-districts.geojson`). Regenerate with `python scripts/generate_tn_map.py`.
