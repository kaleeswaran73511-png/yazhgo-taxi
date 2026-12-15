# DEPLOYMENT AUDIT — YAZHGO TAXI

## 1. Multi-Host Architecture
| Layer | Host | URL | Current Status |
| :--- | :--- | :--- | :--- |
| **Frontend (Primary)** | Vercel (`ai-a334/yazhgo-taxi`) | `https://yazhgo-taxi.vercel.app` | **READY (HTTP 200)** |
| **Frontend (Mirror)** | GitHub Pages (`main` root) | `https://kaleeswaran73511-png.github.io/yazhgo-taxi/` | **Built (HTTP 200)** |
| **Backend API** | Render | `https://yazhgo-taxi.onrender.com` | **Degraded (`503` on `/api/health`)** |

---

## 2. Configuration Analysis
- **Vercel (`vercel.json`):**
  - `framework: null`, `buildCommand: "npm run build:frontend"`, `outputDirectory: "public"`, `cleanUrls: true`.
  - `VITE_API_BASE_URL=https://yazhgo-taxi.onrender.com` is configured in Vercel Production & Preview environments and generates `public/env-config.js` cleanly.
  - All static map assets (`/images/tamil-nadu-route-map.svg`, `/images/tamil-nadu-route-map.png`, `/images/destinations/*.webp`) return HTTP `200` on Vercel.
- **Render (`server.js` + `db.js`):**
  - `/api/vehicles` returns HTTP `200`, confirming the latest commit (`a77e74e`) is running on Render.
  - **Critical Problem 1:** `/api/health` returns **HTTP `503`** (`DATABASE_URL` missing or failing in Render).
  - **Critical Problem 2:** CORS check from `Origin: https://yazhgo-taxi.vercel.app` returned no `Access-Control-Allow-Origin` header (`ALLOWED_ORIGIN` on Render needs `https://yazhgo-taxi.vercel.app,https://kaleeswaran73511-png.github.io`).
- **GitHub Pages + Root Duplication Risk:**
  - GitHub Pages serves from `/` (root), while Vercel serves from `public/`. Maintaining duplicate copies of `index.html`, `style.css`, `script.js`, and `images/` risks divergence if one side is edited without syncing.
