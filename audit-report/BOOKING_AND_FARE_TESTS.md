# BOOKING AND FARE LOGIC TESTS — YAZHGO TAXI

## 1. Current Business Model Verification
- **Automatic Fare Calculation:** **Removed** (by user requirement). Neither frontend nor backend calculates per-km prices, minimum fares, or total amounts.
- **WhatsApp Fare Discussion Workflow:** Customers submit travel details -> backend saves enquiry to PostgreSQL -> confirmation modal opens **"Your Booking Request Has Been Received!"** -> customer clicks **Discuss Fare on WhatsApp** (`https://wa.me/919489038346?text=...`) with URL-encoded trip details and zero calculated prices.

---

## 2. Booking Workflow & Validation Test Matrix

| Test Case | Expected Behavior | Observed Result | Status |
| :--- | :--- | :--- | :---: |
| Valid vehicle selection (`sedan`, `suv`, `crysta`) | Accepted by `shared/vehicles.js` & `server.js` | Verified via `npm test` | **PASS** |
| Local trip forces `one-way` mode | Resets & hides round-trip / return date | Verified via `npm test` & `script.js:126-140` | **PASS** |
| Invalid vehicle (`tempo`) or invalid mode | Rejected with validation error | Verified via `npm test` | **PASS** |
| Zero rate/fare properties in `shared/vehicles.js` | No `oneWayRate`, `roundTripRate`, `calculateFare` | Verified via `npm test` | **PASS** |
| WhatsApp URL & encoding (`919489038346`) | Encoded message, no fare/price included | Verified via Node assertion check | **PASS** |
| Past pickup date / Return date < Pickup date | Blocked by IST date check (`Asia/Kolkata`) | Verified in `script.js:294-301` & `server.js:194-220` | **PASS** (Code) |
| Phone input with `+91` or spaces (`+91 98765 43210`) | Should normalize before validation | Blocked by HTML5 `pattern` + `maxlength="10"` | **FAIL (BUG-003)** |
| 7 passengers with Sedan selected | Should warn or block capacity mismatch | Accepted without warning (`server.js:187`) | **FAIL (BUG-004)** |
| Live `POST /api/bookings` on Render production | Saves to PostgreSQL & returns `201` | Blocked: Render `/api/health` is `503` + missing CORS | **FAIL (BUG-001/002)** |
