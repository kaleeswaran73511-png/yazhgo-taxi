#!/usr/bin/env node
/* Generate a scrypt password hash for ADMIN_PASSWORD_HASH in .env */
const { hashPassword } = require('../auth');

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: node scripts/hash-password.js <your-strong-password-min-8-chars>');
  process.exit(1);
}

console.log('\nAdd this to your backend .env / Render Environment Variables:\n');
console.log(`ADMIN_PASSWORD_HASH=${hashPassword(password)}\n`);
