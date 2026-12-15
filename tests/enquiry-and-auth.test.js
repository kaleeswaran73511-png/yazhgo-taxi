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

console.log('All YazhGo booking enquiry & security tests passed!');
