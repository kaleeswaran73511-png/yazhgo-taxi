/* ==========================================================================
   YAZHGO TAXI — AUTOMATED UNIT TESTS (Pricing Rules & Admin Auth)
   Run with: npm test (requires Node.js >= 18)
   ========================================================================== */
const assert = require('assert');
const pricing = require('../shared/pricing');
const auth = require('../auth');

// 1. Sedan one-way at ₹15/km (no 250 km minimum)
{
  const r = pricing.calculateFare({ vehicle: 'sedan', tripCategory: 'outstation', tripMode: 'one-way', distanceKm: 100 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.appliedRate, 15);
  assert.strictEqual(r.billableKm, 100);
  assert.strictEqual(r.totalFare, 1500);
}

// 2. Sedan round trip at ₹14/km with 250 km minimum
{
  const r = pricing.calculateFare({ vehicle: 'sedan', tripCategory: 'outstation', tripMode: 'round-trip', distanceKm: 120 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.appliedRate, 14);
  assert.strictEqual(r.billableKm, 250);
  assert.strictEqual(r.totalFare, 3500);
}

// 3. SUV one-way at ₹20/km
{
  const r = pricing.calculateFare({ vehicle: 'suv', tripCategory: 'outstation', tripMode: 'one-way', distanceKm: 100 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.appliedRate, 20);
  assert.strictEqual(r.billableKm, 100);
  assert.strictEqual(r.totalFare, 2000);
}

// 4. SUV round trip at ₹19/km with 250 km minimum
{
  const r = pricing.calculateFare({ vehicle: 'suv', tripCategory: 'outstation', tripMode: 'round-trip', distanceKm: 180 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.appliedRate, 19);
  assert.strictEqual(r.billableKm, 250);
  assert.strictEqual(r.totalFare, 4750);
}

// 5. Innova Crysta one-way at ₹24/km
{
  const r = pricing.calculateFare({ vehicle: 'crysta', tripCategory: 'outstation', tripMode: 'one-way', distanceKm: 100 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.appliedRate, 24);
  assert.strictEqual(r.billableKm, 100);
  assert.strictEqual(r.totalFare, 2400);
}

// 6. Innova Crysta round trip at ₹23/km with 250 km minimum
{
  const r = pricing.calculateFare({ vehicle: 'crysta', tripCategory: 'luxury', tripMode: 'round-trip', distanceKm: 90 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.appliedRate, 23);
  assert.strictEqual(r.billableKm, 250);
  assert.strictEqual(r.totalFare, 5750);
}

// 7. Round trips exceeding 250 km use actual distance
{
  const r = pricing.calculateFare({ vehicle: 'sedan', tripCategory: 'outstation', tripMode: 'round-trip', distanceKm: 400 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.billableKm, 400);
  assert.strictEqual(r.totalFare, 5600);
}

// 8. Local category forces one-way pricing even if round-trip was passed
{
  const r = pricing.calculateFare({ vehicle: 'sedan', tripCategory: 'local', tripMode: 'round-trip', distanceKm: 30 });
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.tripMode, 'one-way');
  assert.strictEqual(r.appliedRate, 15);
  assert.strictEqual(r.billableKm, 30);
  assert.strictEqual(r.totalFare, 450);
}

// 9. Reject invalid vehicle & invalid distances
{
  assert.strictEqual(pricing.calculateFare({ vehicle: 'tempo', distanceKm: 100 }).valid, false);
  assert.strictEqual(pricing.calculateFare({ vehicle: 'sedan', distanceKm: 0 }).valid, false);
  assert.strictEqual(pricing.calculateFare({ vehicle: 'sedan', distanceKm: -50 }).valid, false);
}

// 10. Admin password hashing & HMAC session tokens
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

console.log('All 10 YazhGo pricing & security test suites passed!');
