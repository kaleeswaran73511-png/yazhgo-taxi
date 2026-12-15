# Regression Test Results (Stage 3)

**Executed on**: 2026-12-15 (Local Windows environment, after final edit)

## 1. Syntax Checks (`node -c`)
- `server.js`: **PASSED**
- `db.js`: **PASSED**
- `auth.js`: **PASSED**
- `script.js`: **PASSED**
- `public/script.js`: **PASSED**
- `shared/vehicles.js`: **PASSED**
- `public/shared/vehicles.js`: **PASSED**
- `scripts/build-frontend.js`: **PASSED**
- `tests/enquiry-and-auth.test.js`: **PASSED**

## 2. Automated Test Suite (`npm test` -> `node tests/enquiry-and-auth.test.js`)
Output: `All YazhGo booking enquiry & security tests passed!` (Exit code `0`).

Verified test cases in this run:
1. **Vehicle Metadata & Trip Rules**: `sedan`, `suv`, `crysta` valid; `local` forces `one-way`; invalid vehicle/category/mode rejected; zero fare/rate properties in `shared/vehicles.js`.
2. **Security Hashing & Tokens**: `auth.hashPassword` / `auth.verifyPassword` and `auth.createSessionToken` / `auth.verifySessionToken` (including tamper rejection).
3. **HTML & Asset Integrity**: `index.html` and `public/index.html` identical; zero `href="#"` dead links; `videoModal` removed; `favicon.ico` and pinned `lucide@0.468.0` present; all `<img src>` targets exist in both root and `public/`.
4. **Local Ephemeral Express API & CORS Tests**:
   - `GET /api/health` returns `503` (`database: "unavailable"`) when `DATABASE_URL` is absent.
   - `GET /api/vehicles` returns `200` with `sedan.maxPassengers === 4`.
   - `Origin: https://yazhgo-taxi.vercel.app` receives `200` with matching `Access-Control-Allow-Origin`.
   - `Origin: https://evil.example.com` receives `403` with no `Access-Control-Allow-Origin`.
   - `POST /api/bookings` with `vehicle: "sedan"` and `passengers: 5` returns `400` (`Sedan supports up to 4 passengers...`).
   - `POST /api/bookings` with `phone: "+91 98765 43210"` and `passengers: 4` passes validation and reaches DB layer (`503` without `DATABASE_URL`).

## 3. Production Build Check (`npm run build:frontend`)
- **PASSED** (Exit code `0`): generated `public/env-config.js`.

## 4. Not Executed / Blocked Checks
- **Live PostgreSQL Persistence**: **BLOCKED** locally because no live `DATABASE_URL` credential is available in local `.env`.
- **Live Render / Vercel Redeployment Verification**: **NOT DEPLOYED** (held per Stage 4 rule awaiting explicit user approval).
