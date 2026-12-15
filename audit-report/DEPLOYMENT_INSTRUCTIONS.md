# Deployment Instructions & Rollback Guide (Stage 4)

> **Important**: No changes have been deployed yet. Follow these steps after approving the Stage 1 & Stage 2 implementation.

## 1. Render Backend Environment Variables
In the **Render Dashboard -> yazhgo-taxi -> Environment**, verify/set:
- `NODE_ENV=production`
- `DATABASE_URL=<your-postgresql-connection-string>` (Render Postgres / Supabase / Neon)
- `DATABASE_SSL=true` (set to `false` only if using a Render Internal Database URL without SSL)
- `ALLOWED_ORIGIN=https://yazhgo-taxi.vercel.app,https://kaleeswaran73511-png.github.io`
- *(Optional, if using Admin API)*: `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`

## 2. Database Setup
1. Provision or connect your PostgreSQL database (Render PostgreSQL, Supabase, or Neon).
2. Set `DATABASE_URL` in Render Environment Variables.
3. On startup, `server.js` runs `db.initDatabase()` which executes `schema.sql` and non-destructive `ALTER TABLE` migrations automatically.
4. Verify after deploy: `GET https://yazhgo-taxi.onrender.com/api/health` must return HTTP `200` with `"database": "connected"`.

## 3. Vercel Frontend Environment & Build Settings
In **Vercel Dashboard -> ai-a334/yazhgo-taxi -> Settings -> Environment Variables**:
- `VITE_API_BASE_URL=https://yazhgo-taxi.onrender.com`
- `VITE_WHATSAPP_NUMBER=919489038346`

Build & Output settings (`vercel.json` is already configured):
- Build command: `npm run build:frontend`
- Output directory: `public`

## 4. Deployment Commands (After Approval)
1. Push updated files to GitHub `main` (which triggers GitHub Pages and Render auto-deploy if connected).
2. Deploy to the existing Vercel production project:
   `npx vercel --prod --scope ai-a334`

## 5. Rollback Instructions
1. **Local source rollback**: A complete pre-change archive is saved at `C:\Users\kalee\Downloads\yazhgo-taxi\backup-before-stage1-2.zip`.
2. **GitHub / Render rollback**: Revert to commit `a77e74e91b47d209a4408b964d9ba4a241077314` on `kaleeswaran73511-png/yazhgo-taxi` (`main`).
3. **Vercel rollback**: Use `npx vercel rollback <previous-deployment-url> --scope ai-a334` or promote the previous deployment in the Vercel Dashboard.
