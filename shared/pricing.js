/* ==========================================================================
   YAZHGO TAXI — CENTRAL PRICING CONFIGURATION & FARE ENGINE
   Shared between Node.js backend (server.js) and browser frontend (script.js).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YAZHGO_PRICING = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROUND_TRIP_MIN_KM = 250;

  const VEHICLES = {
    sedan: {
      key: 'sedan',
      category: 'Sedan',
      name: 'Sedan (Toyota Etios, Maruti Swift)',
      shortName: 'Sedan',
      models: ['Toyota Etios', 'Maruti Swift'],
      oneWayRate: 15,
      roundTripRate: 14,
      minKmRoundTrip: ROUND_TRIP_MIN_KM,
      maxPassengers: 4,
      capacityLabel: '4 Passengers'
    },
    suv: {
      key: 'suv',
      category: 'SUV',
      name: 'SUV (Toyota Innova, Xylo, Marazzo, Ertiga)',
      shortName: 'SUV',
      models: ['Toyota Innova', 'Mahindra Xylo', 'Mahindra Marazzo', 'Maruti Ertiga'],
      oneWayRate: 20,
      roundTripRate: 19,
      minKmRoundTrip: ROUND_TRIP_MIN_KM,
      maxPassengers: 7,
      capacityLabel: '6–7 Passengers'
    },
    crysta: {
      key: 'crysta',
      category: 'Innova Crysta',
      name: 'Innova Crysta (Toyota Innova Crysta)',
      shortName: 'Innova Crysta',
      models: ['Toyota Innova Crysta'],
      oneWayRate: 24,
      roundTripRate: 23,
      minKmRoundTrip: ROUND_TRIP_MIN_KM,
      maxPassengers: 7,
      capacityLabel: '7 Passengers'
    }
  };

  const VALID_TRIP_CATEGORIES = ['local', 'outstation', 'luxury'];
  const VALID_TRIP_MODES = ['one-way', 'round-trip'];
  const VALID_STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];

  function normalizeVehicleKey(vehicleInput) {
    const raw = String(vehicleInput || '').trim().toLowerCase();
    if (raw === 'sedan') return 'sedan';
    if (raw === 'suv') return 'suv';
    if (raw === 'crysta' || raw === 'premium' || raw === 'innova crysta') return 'crysta';
    return null;
  }

  /**
   * Authoritative fare calculation shared by frontend & backend.
   * - One-way: Total fare = Distance × One-way rate (no 250 km minimum)
   * - Round-trip: Billable km = max(Distance, 250), Total fare = Billable km × Round-trip rate
   * - Local trips always use one-way pricing (never round-trip minimum).
   */
  function calculateFare({ vehicle, tripCategory = 'outstation', tripMode = 'one-way', distanceKm }) {
    const vehicleKey = normalizeVehicleKey(vehicle);
    if (!vehicleKey || !VEHICLES[vehicleKey]) {
      return { valid: false, error: 'Invalid vehicle category selected.' };
    }

    const cat = String(tripCategory || 'outstation').trim().toLowerCase();
    if (!VALID_TRIP_CATEGORIES.includes(cat)) {
      return { valid: false, error: 'Invalid trip category selected.' };
    }

    // Local rides must never retain round-trip mode
    const effectiveMode = cat === 'local' ? 'one-way' : String(tripMode || 'one-way').trim().toLowerCase();
    if (!VALID_TRIP_MODES.includes(effectiveMode)) {
      return { valid: false, error: 'Invalid trip type selected.' };
    }

    const dist = Number(distanceKm);
    if (!Number.isFinite(dist) || dist <= 0 || dist > 10000) {
      return { valid: false, error: 'Please enter a valid distance between 1 and 10,000 km.' };
    }

    const roundedDist = Math.round(dist);
    const veh = VEHICLES[vehicleKey];
    const isRoundTrip = effectiveMode === 'round-trip';
    const appliedRate = isRoundTrip ? veh.roundTripRate : veh.oneWayRate;
    const billableKm = isRoundTrip ? Math.max(roundedDist, veh.minKmRoundTrip) : roundedDist;
    const totalFare = billableKm * appliedRate;

    return {
      valid: true,
      vehicleKey: veh.key,
      vehicleName: veh.name,
      vehicleShortName: veh.shortName,
      tripCategory: cat,
      tripMode: effectiveMode,
      distanceKm: roundedDist,
      billableKm,
      appliedRate,
      minKmApplied: isRoundTrip && roundedDist < veh.minKmRoundTrip,
      totalFare
    };
  }

  return {
    ROUND_TRIP_MIN_KM,
    VEHICLES,
    VALID_TRIP_CATEGORIES,
    VALID_TRIP_MODES,
    VALID_STATUSES,
    normalizeVehicleKey,
    calculateFare
  };
}));
