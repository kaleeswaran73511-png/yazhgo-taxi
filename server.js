/* ==========================================================================
   YAZHGO TAXI — PRODUCTION EXPRESS BACKEND SERVER
   - PostgreSQL persistence for booking enquiries (db.js)
   - Shared vehicle & trip validation (shared/vehicles.js)
   - Rate limiting, strict CORS, input validation & Asia/Kolkata date checks
   - No Telegram integration & no automatic fare calculation
   ========================================================================== */

require('dotenv').config();

const express = require('express');
const crypto = require('crypto');
const path = require('path');

const vehicles = require('./shared/vehicles');
const db = require('./db');
const auth = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Trust proxy when behind Render / reverse proxy for accurate rate-limit IPs
app.set('trust proxy', 1);

// ---------- Security Headers & Body Size Limit ----------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

app.use(express.json({ limit: '50kb' }));

// ---------- CORS Configuration ----------
const DEFAULT_PROD_ORIGINS = [
  'https://yazhgo-taxi.vercel.app',
  'https://kaleeswaran73511-png.github.io'
];

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5500',
  'http://127.0.0.1:5500'
];

function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGIN || '';
  const parsed = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter((s) => s && s !== '*');

  if (parsed.length > 0) {
    return parsed;
  }
  return IS_PROD ? DEFAULT_PROD_ORIGINS : DEFAULT_DEV_ORIGINS;
}

function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.includes(normalized);
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();
  const originAllowed = isOriginAllowed(origin, allowedOrigins);

  if (origin && originAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  } else if (origin) {
    res.setHeader('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    if (origin && !originAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Origin not allowed by CORS policy.'
      });
    }
    return res.sendStatus(204);
  }

  if (origin && !originAllowed && req.path.startsWith('/api/')) {
    return res.status(403).json({
      success: false,
      message: 'Origin not allowed by CORS policy.'
    });
  }

  next();
});

// ---------- Sliding-Window Rate Limiter ----------
function createRateLimiter({ windowMs, maxRequests, message }) {
  const hits = new Map();

  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [ip, timestamps] of hits.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) hits.delete(ip);
      else hits.set(ip, recent);
    }
  }, Math.min(windowMs, 60000));
  if (timer.unref) timer.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(ip) || []).filter((ts) => ts > cutoff);

    if (recent.length >= maxRequests) {
      return res.status(429).json({
        success: false,
        message: message || 'Too many requests. Please try again shortly.'
      });
    }

    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

const bookingLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many booking enquiries from this network. Please wait a few minutes or contact us on WhatsApp.'
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many login attempts. Please wait 15 minutes before trying again.'
});

// ---------- Static Frontend Serving (Local Dev / Monolithic Host) ----------
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Helpers ----------
function sanitizeText(value, maxLen = 200) {
  return String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function isValidISODate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function generateBookingId() {
  const datePart = getTodayIST().replace(/-/g, '');
  const randHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `YZG-${datePart}-${randHex}`;
}

// ---------- Public API Routes ----------

// 1. Health Check
app.get('/api/health', async (req, res) => {
  const dbStatus = await db.checkHealth();
  const ok = dbStatus.connected;

  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    service: 'YazhGo Taxi Booking Enquiry API',
    database: dbStatus.connected ? 'connected' : 'unavailable',
    timestamp: new Date().toISOString()
  });
});

// 2. Vehicle Metadata (No pricing / rates)
app.get('/api/vehicles', (req, res) => {
  res.json({
    success: true,
    vehicles: vehicles.VEHICLES
  });
});

function normalizeIndianPhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

// 3. Create Booking Enquiry (Validates & Saves to PostgreSQL; Fare discussed on WhatsApp)
app.post('/api/bookings', bookingLimiter, async (req, res) => {
  const customerName = sanitizeText(req.body.name, 120);
  const phone = normalizeIndianPhone(sanitizeText(req.body.phone, 24));
  const pickup = sanitizeText(req.body.pickup, 255);
  const dropLocation = sanitizeText(req.body.drop, 255);
  const tripCategory = sanitizeText(req.body.tripType || req.body.tripCategory || 'outstation', 32).toLowerCase();
  const tripMode = sanitizeText(req.body.tripMode || 'one-way', 32).toLowerCase();
  const vehicle = sanitizeText(req.body.vehicle, 32);
  const passengers = Number(req.body.passengers);
  const pickupDate = sanitizeText(req.body.pickupDate, 16);
  const pickupTime = sanitizeText(req.body.pickupTime, 16);
  const rawReturnDate = sanitizeText(req.body.returnDate, 16);
  const additionalRequirements = sanitizeText(req.body.additionalRequirements || '', 500);
  const rawDistance = req.body.distance !== undefined && req.body.distance !== '' && req.body.distance !== null
    ? Number(req.body.distance)
    : null;

  const errors = [];
  if (customerName.length < 2) errors.push('Customer name must be at least 2 characters.');
  if (!/^[6-9][0-9]{9}$/.test(phone)) errors.push('Valid 10-digit Indian mobile number is required.');
  if (pickup.length < 2) errors.push('Pickup location is required.');
  if (dropLocation.length < 2) errors.push('Drop location is required.');
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 12) {
    errors.push('Valid passenger count (1–12) is required.');
  }

  if (rawDistance !== null && (!Number.isFinite(rawDistance) || rawDistance <= 0 || rawDistance > 10000)) {
    errors.push('Optional trip distance must be between 1 and 10,000 km.');
  }

  const todayIST = getTodayIST();
  if (!isValidISODate(pickupDate)) {
    errors.push('Valid pickup date (YYYY-MM-DD) is required.');
  } else if (pickupDate < todayIST) {
    errors.push('Pickup date cannot be in the past.');
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(pickupTime)) {
    errors.push('Valid pickup time (HH:MM) is required.');
  }

  const selection = vehicles.validateTripSelection({
    vehicle,
    tripCategory,
    tripMode
  });

  if (!selection.valid) {
    errors.push(selection.error);
  } else if (Number.isInteger(passengers) && passengers >= 1) {
    const vehicleMeta = vehicles.VEHICLES[selection.vehicleKey];
    const maxPax = vehicleMeta ? vehicleMeta.maxPassengers : 7;
    if (passengers > maxPax) {
      errors.push(`${vehicleMeta.shortName} supports up to ${maxPax} passengers. Please choose SUV or Innova Crysta for ${passengers} passengers.`);
    }
  }

  let effectiveReturnDate = null;
  if (selection.valid && selection.tripMode === 'round-trip') {
    if (!isValidISODate(rawReturnDate)) {
      errors.push('Return date is required for round-trip journeys.');
    } else if (isValidISODate(pickupDate) && rawReturnDate < pickupDate) {
      errors.push('Return date cannot be earlier than pickup date.');
    } else {
      effectiveReturnDate = rawReturnDate;
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: errors.join(' ')
    });
  }

  const bookingId = generateBookingId();

  let savedBooking;
  try {
    savedBooking = await db.createBooking({
      bookingId,
      customerName,
      phone,
      pickup,
      dropLocation,
      tripCategory: selection.tripCategory,
      tripMode: selection.tripMode,
      vehicleKey: selection.vehicleKey,
      vehicleName: selection.vehicleName,
      passengers,
      pickupDate,
      pickupTime,
      returnDate: effectiveReturnDate,
      distanceKm: rawDistance ? Math.round(rawDistance) : null,
      additionalRequirements: additionalRequirements || null,
      status: 'Pending'
    });
  } catch (err) {
    console.error('[Bookings] Database save failed:', err.message);
    return res.status(503).json({
      success: false,
      message: 'Unable to save booking enquiry right now due to a database error. Please try again or contact us on WhatsApp.'
    });
  }

  return res.status(201).json({
    success: true,
    message: 'Booking enquiry saved successfully.',
    booking: savedBooking
  });
});

// ---------- Protected Management API Routes (No Public Customer Data Exposure) ----------

app.post('/api/admin/login', loginLimiter, (req, res) => {
  const username = sanitizeText(req.body.username, 64);
  const password = String(req.body.password || '');

  if (!process.env.ADMIN_PASSWORD_HASH && !(process.env.ADMIN_PASSWORD && !IS_PROD)) {
    return res.status(503).json({
      success: false,
      message: 'Admin authentication is not configured on the server.'
    });
  }

  if (!auth.verifyAdminCredentials(username, password)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid administrator username or password.'
    });
  }

  const token = auth.createSessionToken(username);
  return res.json({
    success: true,
    token,
    admin: { username }
  });
});

app.get('/api/admin/bookings', auth.requireAdminAuth, async (req, res) => {
  try {
    const search = sanitizeText(req.query.search, 100);
    const status = sanitizeText(req.query.status, 24);
    const vehicle = vehicles.normalizeVehicleKey(req.query.vehicle) || '';
    const date = isValidISODate(String(req.query.date || '')) ? String(req.query.date) : '';
    const limit = Number(req.query.limit) || 100;
    const offset = Number(req.query.offset) || 0;

    if (status && !vehicles.VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status filter.' });
    }

    const data = await db.listBookings({ search, status, vehicle, date, limit, offset });
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('[Admin] List bookings failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to retrieve bookings.' });
  }
});

app.patch('/api/admin/bookings/:id', auth.requireAdminAuth, async (req, res) => {
  const status = sanitizeText(req.body.status, 24);
  if (!vehicles.VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Status must be one of: ${vehicles.VALID_STATUSES.join(', ')}.`
    });
  }

  try {
    const updated = await db.updateBookingStatus(sanitizeText(req.params.id, 32), status);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    res.json({ success: true, booking: updated });
  } catch (err) {
    console.error('[Admin] Update status failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to update booking status.' });
  }
});

app.delete('/api/admin/bookings/:id', auth.requireAdminAuth, async (req, res) => {
  try {
    const deleted = await db.deleteBooking(sanitizeText(req.params.id, 32));
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    res.json({ success: true, message: 'Booking deleted.' });
  } catch (err) {
    console.error('[Admin] Delete booking failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to delete booking.' });
  }
});

// ---------- Fallback & Global Error Handler ----------
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request payload is too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, message: 'Malformed JSON request body.' });
  }
  console.error('[Server] Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

// ---------- Startup ----------
async function startServer() {
  if (process.env.DATABASE_URL) {
    try {
      await db.initDatabase();
    } catch (err) {
      console.error('[Startup] Database initialization failed:', err.message);
      if (IS_PROD) process.exit(1);
    }
  } else {
    console.warn('[Startup] DATABASE_URL is not set. Booking persistence will return 503 until configured.');
  }

  app.listen(PORT, () => {
    console.log(`YazhGo Taxi API running on port ${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
