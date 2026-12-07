#!/usr/bin/env node
/* ==========================================================================
   Build-time frontend config generator for Vercel / static hosting.
   Reads VITE_API_BASE_URL (or API_BASE_URL) from environment and writes
   public/env-config.js without exposing any backend secrets.
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const rawApiUrl = process.env.VITE_API_BASE_URL || process.env.API_BASE_URL || '';
const cleanApiUrl = String(rawApiUrl).trim().replace(/\/+$/, '');
const businessWhatsapp = String(process.env.VITE_WHATSAPP_NUMBER || '919489038346').replace(/[^0-9]/g, '');

const output = `// Auto-generated at build time by scripts/build-frontend.js
window.__YAZHGO_CONFIG__ = {
  API_BASE_URL: ${JSON.stringify(cleanApiUrl)},
  WHATSAPP_NUMBER: ${JSON.stringify(businessWhatsapp || '919489038346')}
};
`;

const targetPath = path.join(__dirname, '..', 'public', 'env-config.js');
fs.writeFileSync(targetPath, output, 'utf-8');
console.log(`[build-frontend] Wrote ${targetPath} (API_BASE_URL=${cleanApiUrl || '(same-origin)'})`);
