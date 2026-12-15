/* ==========================================================================
   YAZHGO TAXI — SHARED VEHICLE & TRIP METADATA
   Shared between Node.js backend (server.js) and browser frontend (script.js).
   Contains vehicle models, passenger capacities, and valid trip options only.
   Fares are discussed and finalized directly via WhatsApp.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YAZHGO_VEHICLES = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VEHICLES = {
    sedan: {
      key: 'sedan',
      category: 'Sedan',
      name: 'Sedan (Toyota Etios, Maruti Swift)',
      shortName: 'Sedan',
      models: ['Toyota Etios', 'Maruti Swift'],
      maxPassengers: 4,
      capacityLabel: '4 Passengers'
    },
    suv: {
      key: 'suv',
      category: 'SUV',
      name: 'SUV (Toyota Innova, Xylo, Marazzo, Ertiga)',
      shortName: 'SUV',
      models: ['Toyota Innova', 'Mahindra Xylo', 'Mahindra Marazzo', 'Maruti Ertiga'],
      maxPassengers: 7,
      capacityLabel: '6–7 Passengers'
    },
    crysta: {
      key: 'crysta',
      category: 'Innova Crysta',
      name: 'Innova Crysta (Toyota Innova Crysta)',
      shortName: 'Innova Crysta',
      models: ['Toyota Innova Crysta'],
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

  function validateTripSelection({ vehicle, tripCategory = 'outstation', tripMode = 'one-way' }) {
    const vehicleKey = normalizeVehicleKey(vehicle);
    if (!vehicleKey || !VEHICLES[vehicleKey]) {
      return { valid: false, error: 'Invalid vehicle preference selected.' };
    }

    const cat = String(tripCategory || 'outstation').trim().toLowerCase();
    if (!VALID_TRIP_CATEGORIES.includes(cat)) {
      return { valid: false, error: 'Invalid journey category selected.' };
    }

    // Local rides must never retain round-trip mode
    const effectiveMode = cat === 'local' ? 'one-way' : String(tripMode || 'one-way').trim().toLowerCase();
    if (!VALID_TRIP_MODES.includes(effectiveMode)) {
      return { valid: false, error: 'Invalid journey type selected.' };
    }

    const veh = VEHICLES[vehicleKey];
    return {
      valid: true,
      vehicleKey: veh.key,
      vehicleName: veh.name,
      vehicleShortName: veh.shortName,
      tripCategory: cat,
      tripMode: effectiveMode
    };
  }

  return {
    VEHICLES,
    VALID_TRIP_CATEGORIES,
    VALID_TRIP_MODES,
    VALID_STATUSES,
    normalizeVehicleKey,
    validateTripSelection
  };
}));
