/* ==========================================================================
   YAZHGO TAXI — AUTOMATED UNIT TESTS (Vehicle Validation, WhatsApp & Security)
   Run with: npm test
   ========================================================================== */
const assert = require('assert');
const vehicles = require('../shared/vehicles');
const auth = require('../auth');

// 1. Validate official vehicle categories (Sedan, SUV, Innova Crysta)
{
  const s = vehicles.validateTripSelection({ vehicle: 'sedan', tripCategory: 'outstation', tripMode: 'one-way' });
  assert.strictEqual(s.valid, true);
  assert.strictEqual(s.vehicleKey, 'sedan');
  assert.strictEqual(s.tripMode, 'one-way');

  const suv = vehicles.validateTripSelection({ vehicle: 'suv', tripCategory: 'outstation', tripMode: 'round-trip' });
  assert.strictEqual(suv.valid, true);
  assert.strictEqual(suv.vehicleKey, 'suv');
  assert.strictEqual(suv.tripMode, 'round-trip');

  const cr = vehicles.validateTripSelection({ vehicle: 'crysta', tripCategory: 'luxury', tripMode: 'round-trip' });
  assert.strictEqual(cr.valid, true);
  assert.strictEqual(cr.vehicleKey, 'crysta');
}

// 2. Local category forces one-way mode (never retains round-trip)
{
  const local = vehicles.validateTripSelection({ vehicle: 'sedan', tripCategory: 'local', tripMode: 'round-trip' });
  assert.strictEqual(local.valid, true);
  assert.strictEqual(local.tripMode, 'one-way');
}

// 3. Reject invalid vehicle or trip mode
{
  assert.strictEqual(vehicles.validateTripSelection({ vehicle: 'tempo' }).valid, false);
  assert.strictEqual(vehicles.validateTripSelection({ vehicle: 'sedan', tripCategory: 'invalid' }).valid, false);
  assert.strictEqual(vehicles.validateTripSelection({ vehicle: 'sedan', tripMode: 'invalid' }).valid, false);
}

// 4. Verify zero fare/price calculation properties exist in shared/vehicles.js
{
  for (const key of Object.keys(vehicles.VEHICLES)) {
    const v = vehicles.VEHICLES[key];
    assert.strictEqual(v.oneWayRate, undefined);
    assert.strictEqual(v.roundTripRate, undefined);
    assert.strictEqual(v.minKmRoundTrip, undefined);
  }
  assert.strictEqual(vehicles.calculateFare, undefined);
}

// 5. Security: scrypt password hashing & HMAC session tokens
{
  const hash = auth.hashPassword('StrongAdminPass#2026');
  assert.strictEqual(auth.verifyPassword('StrongAdminPass#2026', hash), true);
  assert.strictEqual(auth.verifyPassword('WrongPass', hash), false);

  const token = auth.createSessionToken('admin');
  const verified = auth.verifySessionToken(token);
  assert.ok(verified);
  assert.strictEqual(verified.sub, 'admin');
  assert.strictEqual(auth.verifySessionToken(token + 'tampered'), null);
}

// 6. Stage 1 & 2 Regression Tests: Capacity, Phone Normalization, CORS, Assets
const fs = require('fs');
const path = require('path');
const http = require('http');

async function runHttpAndAssetTests() {
  // Check HTML & static assets integrity
  const rootDir = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
  const pubHtml = fs.readFileSync(path.join(rootDir, 'public', 'index.html'), 'utf-8');
  assert.strictEqual(html, pubHtml, 'index.html and public/index.html must be in sync');
  assert.ok(!html.includes('href="#"'), 'No dead href="#" links should remain in index.html');
  assert.ok(!html.includes('videoModal'), 'Dead videoModal should be removed');
  assert.ok(html.includes('favicon.ico'), 'favicon.ico link should be present');
  assert.ok(html.includes('https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js'), 'Lucide CDN must be pinned');

  const imgRegex = /<img\s+[^>]*src="([^"]+)"/g;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const src = match[1];
    assert.ok(fs.existsSync(path.join(rootDir, src)), `Missing root image: ${src}`);
    assert.ok(fs.existsSync(path.join(rootDir, 'public', src)), `Missing public image: ${src}`);
  }

  // Test Express endpoints & CORS on ephemeral port (no prod DB touched)
  process.env.ALLOWED_ORIGIN = 'https://yazhgo-taxi.vercel.app,https://kaleeswaran73511-png.github.io';
  delete process.env.DATABASE_URL;
  const app = require('../server');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Health endpoint returns 503 cleanly when DATABASE_URL is absent
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 503);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthJson.database, 'unavailable');

    // Vehicles endpoint
    const vehRes = await fetch(`${baseUrl}/api/vehicles`);
    assert.strictEqual(vehRes.status, 200);
    const vehJson = await vehRes.json();
    assert.strictEqual(vehJson.vehicles.sedan.maxPassengers, 4);

    // CORS approved origin
    const corsOk = await fetch(`${baseUrl}/api/vehicles`, {
      headers: { Origin: 'https://yazhgo-taxi.vercel.app' }
    });
    assert.strictEqual(corsOk.status, 200);
    assert.strictEqual(corsOk.headers.get('access-control-allow-origin'), 'https://yazhgo-taxi.vercel.app');

    // CORS unapproved origin rejected
    const corsBad = await fetch(`${baseUrl}/api/vehicles`, {
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.strictEqual(corsBad.status, 403);
    assert.strictEqual(corsBad.headers.get('access-control-allow-origin'), null);

    // Passenger capacity enforcement (5 passengers on Sedan -> 400)
    const today = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const capRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Customer',
        phone: '+91 98765 43210',
        pickup: 'Chennai',
        drop: 'Madurai',
        tripType: 'outstation',
        tripMode: 'one-way',
        vehicle: 'sedan',
        passengers: 5,
        pickupDate: today,
        pickupTime: '10:00'
      })
    });
    assert.strictEqual(capRes.status, 400);
    const capJson = await capRes.json();
    assert.ok(capJson.message.includes('Sedan supports up to 4 passengers'), `Unexpected error: ${capJson.message}`);

    // Phone normalization passes validation & hits 503 (DB unavailable) rather than 400
    const phoneOkRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Customer',
        phone: '+91 98765 43210',
        pickup: 'Chennai',
        drop: 'Madurai',
        tripType: 'outstation',
        tripMode: 'one-way',
        vehicle: 'sedan',
        passengers: 4,
        pickupDate: today,
        pickupTime: '10:00'
      })
    });
    assert.strictEqual(phoneOkRes.status, 503);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

runHttpAndAssetTests()
  .then(() => {
    console.log('All YazhGo booking enquiry & security tests passed!');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
