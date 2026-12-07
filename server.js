/* ==========================================================================
   YAZHGO TAXI — PRODUCTION EXPRESS BACKEND SERVER
   - PostgreSQL persistence (db.js)
   - Shared central pricing engine (shared/pricing.js)
   - Secure Admin Auth + Privacy-protected Admin API (auth.js)
   - Telegram HTML-escaped notifications
   - Rate limiting, strict CORS, input validation & Asia/Kolkata date checks
   ========================================================================== */

require('dotenv').config();

const express = require('express');
const crypto = require('crypto');
const path = require('path');

const pricing = require('./shared/pricing');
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
function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGIN || '';
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();

  if (origin) {
    if (allowedOrigins.includes(origin) || (!IS_PROD && allowedOrigins.length === 0)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else if (allowedOrigins.includes('*') && !IS_PROD) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// ---------- Sliding-Window Rate Limiter ----------
function createRateLimiter({ windowMs, maxRequests, message }) {
  const hits = new Map();

  // Periodic cleanup to avoid unbounded memory growth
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
  message: 'Too many booking attempts from this network. Please wait a few minutes or call +91 94890 38346.'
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

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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

// ---------- Telegram Notification Service (HTML Escaped) ----------
async function sendTelegramNotification(booking) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return { sent: false, reason: 'Telegram credentials not configured on server.' };
  }

  const returnLine = booking.tripMode === 'round-trip' && booking.returnDate
    ? `\n<b>Return Date:</b> ${escapeHtml(booking.returnDate)}`
    : '';

  const text =
    `<b>NEW YAZHGO RIDE BOOKING</b>\n\n` +
    `<b>Booking ID:</b> <code>${escapeHtml(booking.bookingId)}</code>\n` +
    `<b>Customer:</b> ${escapeHtml(booking.customerName)}\n` +
    `<b>Phone:</b> ${escapeHtml(booking.phone)}\n` +
    `<b>Category:</b> ${escapeHtml(booking.tripCategory.toUpperCase())} (${escapeHtml(booking.tripMode)})\n` +
    `<b>Pickup:</b> ${escapeHtml(booking.pickup)}\n` +
    `<b>Drop:</b> ${escapeHtml(booking.drop)}\n` +
    `<b>Pickup Date/Time:</b> ${escapeHtml(booking.pickupDate)} at ${escapeHtml(booking.pickupTime)}` +
    `${returnLine}\n` +
    `<b>Vehicle:</b> ${escapeHtml(booking.vehicleName)}\n` +
    `<b>Passengers:</b> ${escapeHtml(booking.passengers)}\n` +
    `<b>Distance:</b> ${escapeHtml(booking.distanceKm)} km (Billable: ${escapeHtml(booking.billableKm)} km)\n` +
    `<b>Rate:</b> ₹${escapeHtml(booking.appliedRate)}/km\n` +
    `<b>Total Fare:</b> ₹${escapeHtml(booking.totalFare.toLocaleString('en-IN'))}\n` +
    `<b>Status:</b> ${escapeHtml(booking.status)}`;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });

    const result = await response.json();
    if (!response.ok || !result.ok) {
      console.error('[Telegram] API error:', result.description || response.status);
      return { sent: false, reason: result.description || 'Telegram API rejected the message.' };
    }

    return { sent: true };
  } catch (err) {
    console.error('[Telegram] Request failed:', err.message);
    return { sent: false, reason: 'Failed to reach Telegram API.' };
  }
}

// ---------- Public API Routes ----------

// 1. Health Check
app.get('/api/health', async (req, res) => {
  const dbStatus = await db.checkHealth();
  const telegramConfigured = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  const ok = dbStatus.connected;

  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    service: 'YazhGo Taxi Booking API',
    database: dbStatus.connected ? 'connected' : 'unavailable',
    telegramConfigured,
    timestamp: new Date().toISOString()
  });
});

// 2. Central Pricing Metadata
app.get('/api/pricing', (req, res) => {
  res.json({
    success: true,
    roundTripMinKm: pricing.ROUND_TRIP_MIN_KM,
    vehicles: pricing.VEHICLES
  });
});

// 3. Optional Backend Distance Service (Google Maps Distance Matrix if configured)
app.post('/api/distance', async (req, res) => {
  const pickup = sanitizeText(req.body.pickup, 200);
  const drop = sanitizeText(req.body.drop, 200);

  if (!pickup || !drop) {
    return res.status(400).json({
      success: false,
      available: false,
      message: 'Both pickup and drop locations are required.'
    });
  }

  const googleKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!googleKey) {
    return res.json({
      success: false,
      available: false,
      message: 'Live route distance service is not configured. Please enter the estimated trip distance in km.'
    });
  }

  try {
    const params = new URLSearchParams({
      origins: pickup,
      destinations: drop,
      region: 'in',
      key: googleKey
    });
    const gmRes = await fetch(`https://maps.googleapis.com/maps/api/distancematrix/json?${params.toString()}`);
    const gmData = await gmRes.json();
    const element = gmData?.rows?.[0]?.elements?.[0];

    if (gmData.status === 'OK' && element?.status === 'OK' && element.distance?.value) {
      const distanceKm = Math.max(1, Math.round(element.distance.value / 1000));
      return res.json({
        success: true,
        available: true,
        distanceKm,
        durationText: element.duration?.text || '',
        source: 'google_maps'
      });
    }

    return res.json({
      success: false,
      available: false,
      message: 'Could not calculate route distance automatically. Please enter your trip distance in km.'
    });
  } catch (err) {
    console.error('[Distance] Lookup error:', err.message);
    return res.status(502).json({
      success: false,
      available: false,
      message: 'Distance service temporarily unavailable. Please enter your trip distance in km.'
    });
  }
});

// 4. Create Booking (Validates, Recalculates Fare, Saves to DB, Notifies Telegram)
app.post('/api/bookings', bookingLimiter, async (req, res) => {
  const customerName = sanitizeText(req.body.name, 120);
  const phone = sanitizeText(req.body.phone, 15).replace(/\s+/g, '');
  const pickup = sanitizeText(req.body.pickup, 255);
  const dropLocation = sanitizeText(req.body.drop, 255);
  const tripCategory = sanitizeText(req.body.tripType || req.body.tripCategory || 'outstation', 32).toLowerCase();
  const tripMode = sanitizeText(req.body.tripMode || 'one-way', 32).toLowerCase();
  const vehicle = sanitizeText(req.body.vehicle, 32);
  const passengers = Number(req.body.passengers);
  const pickupDate = sanitizeText(req.body.pickupDate, 16);
  const pickupTime = sanitizeText(req.body.pickupTime, 16);
  const rawReturnDate = sanitizeText(req.body.returnDate, 16);
  const distanceKm = Number(req.body.distance);

  const errors = [];
  if (customerName.length < 2) errors.push('Customer name must be at least 2 characters.');
  if (!/^[6-9][0-9]{9}$/.test(phone)) errors.push('Valid 10-digit Indian mobile number is required.');
  if (pickup.length < 2) errors.push('Pickup location is required.');
  if (dropLocation.length < 2) errors.push('Drop location is required.');
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 12) {
    errors.push('Valid passenger count (1–12) is required.');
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

  // Central pricing validation & fare calculation (ignores any client-submitted fare)
  const fareResult = pricing.calculateFare({
    vehicle,
    tripCategory,
    tripMode,
    distanceKm
  });

  if (!fareResult.valid) {
    errors.push(fareResult.error);
  }

  let effectiveReturnDate = null;
  if (fareResult.valid && fareResult.tripMode === 'round-trip') {
    if (!isValidISODate(rawReturnDate)) {
      errors.push('Return date is required for round-trip bookings.');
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
      tripCategory: fareResult.tripCategory,
      tripMode: fareResult.tripMode,
      vehicleKey: fareResult.vehicleKey,
      vehicleName: fareResult.vehicleName,
      passengers,
      pickupDate,
      pickupTime,
      returnDate: effectiveReturnDate,
      distanceKm: fareResult.distanceKm,
      appliedRate: fareResult.appliedRate,
      billableKm: fareResult.billableKm,
      totalFare: fareResult.totalFare,
      status: 'Pending',
      telegramNotified: false
    });
  } catch (err) {
    console.error('[Bookings] Database save failed:', err.message);
    return res.status(503).json({
      success: false,
      message: 'Unable to save booking right now due to a database error. Please try again or contact us on WhatsApp.'
    });
  }

  // Send Telegram alert independently — failure must not discard the saved booking
  const telegramResult = await sendTelegramNotification(savedBooking);
  if (telegramResult.sent) {
    try {
      await db.markTelegramNotified(savedBooking.bookingId, true);
      savedBooking.telegramNotified = true;
    } catch (err) {
      console.warn('[Bookings] Could not update telegram_notified flag:', err.message);
    }
  }

  return res.status(201).json({
    success: true,
    message: 'Booking saved successfully.',
    booking: savedBooking,
    telegramNotified: telegramResult.sent,
    telegramError: telegramResult.sent ? null : telegramResult.reason
  });
});

// ---------- Admin API Routes (Protected) ----------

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

app.get('/api/admin/me', auth.requireAdminAuth, (req, res) => {
  res.json({ success: true, admin: { username: req.admin.sub } });
});

app.get('/api/admin/bookings', auth.requireAdminAuth, async (req, res) => {
  try {
    const search = sanitizeText(req.query.search, 100);
    const status = sanitizeText(req.query.status, 24);
    const vehicle = pricing.normalizeVehicleKey(req.query.vehicle) || '';
    const date = isValidISODate(String(req.query.date || '')) ? String(req.query.date) : '';
    const limit = Number(req.query.limit) || 100;
    const offset = Number(req.query.offset) || 0;

    if (status && !pricing.VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status filter.' });
    }

    const data = await db.listBookings({ search, status, vehicle, date, limit, offset });
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('[Admin] List bookings failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to retrieve bookings.' });
  }
});

app.get('/api/admin/bookings/:id', auth.requireAdminAuth, async (req, res) => {
  try {
    const booking = await db.getBookingById(sanitizeText(req.params.id, 32));
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    res.json({ success: true, booking });
  } catch (err) {
    console.error('[Admin] Get booking failed:', err.message);
    res.status(500).json({ success: false, message: 'Failed to retrieve booking details.' });
  }
});

app.patch('/api/admin/bookings/:id', auth.requireAdminAuth, async (req, res) => {
  const status = sanitizeText(req.body.status, 24);
  if (!pricing.VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Status must be one of: ${pricing.VALID_STATUSES.join(', ')}.`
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
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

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
