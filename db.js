/* ==========================================================================
   YAZHGO TAXI — POSTGRESQL DATABASE LAYER (pg)
   Compatible with Supabase, Neon, and Render Managed PostgreSQL.
   Preserves existing booking records while supporting enquiry-only workflow.
   ========================================================================== */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

let pool = null;
let dbInitialized = false;

function getPool() {
  if (pool) return pool;
  const connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not configured. Set DATABASE_URL in Render Environment Variables.');
  }
  if (!/^postgres(ql)?:\/\//i.test(connectionString)) {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection string (postgresql://...).');
  }

  const sslEnv = String(process.env.DATABASE_SSL || '').trim().toLowerCase();
  const useSSL =
    sslEnv === 'false'
      ? false
      : sslEnv === 'true' ||
        connectionString.includes('supabase.co') ||
        connectionString.includes('neon.tech') ||
        connectionString.includes('render.com') ||
        process.env.NODE_ENV === 'production';

  pool = new Pool({
    connectionString,
    ssl: useSSL ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });

  pool.on('error', (err) => {
    console.error('[DB] Unexpected PostgreSQL pool error:', err && err.message ? err.message : 'Unknown pool error');
  });

  return pool;
}

async function initDatabase() {
  const p = getPool();
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await p.query(schemaSql);

  // Non-destructive migration for existing deployments to preserve existing records
  const migrations = [
    'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS additional_requirements TEXT',
    'ALTER TABLE bookings ALTER COLUMN distance_km DROP NOT NULL',
    'ALTER TABLE bookings ALTER COLUMN applied_rate DROP NOT NULL',
    'ALTER TABLE bookings ALTER COLUMN billable_km DROP NOT NULL',
    'ALTER TABLE bookings ALTER COLUMN total_fare DROP NOT NULL'
  ];
  for (const stmt of migrations) {
    try {
      await p.query(stmt);
    } catch {
      // Ignore if legacy columns do not exist on fresh schema
    }
  }

  dbInitialized = true;
  console.log('[DB] PostgreSQL schema verified.');
}

async function checkHealth() {
  if (!process.env.DATABASE_URL) {
    return { connected: false, reason: 'DATABASE_URL not set' };
  }
  try {
    const p = getPool();
    await p.query('SELECT 1');
    return { connected: true, initialized: dbInitialized };
  } catch (err) {
    return { connected: false, reason: err.message };
  }
}

async function createBooking(record) {
  const p = getPool();
  const sql = `
    INSERT INTO bookings (
      booking_id, customer_name, phone, pickup, drop_location,
      trip_category, trip_mode, vehicle_key, vehicle_name, passengers,
      pickup_date, pickup_time, return_date, distance_km, additional_requirements, status
    ) VALUES (
      $1, $2, $3, $4, $5,
      $6, $7, $8, $9, $10,
      $11, $12, $13, $14, $15, $16
    )
    RETURNING *;
  `;
  const values = [
    record.bookingId,
    record.customerName,
    record.phone,
    record.pickup,
    record.dropLocation,
    record.tripCategory,
    record.tripMode,
    record.vehicleKey,
    record.vehicleName,
    record.passengers,
    record.pickupDate,
    record.pickupTime,
    record.returnDate || null,
    record.distanceKm || null,
    record.additionalRequirements || null,
    record.status || 'Pending'
  ];

  const result = await p.query(sql, values);
  return mapRowToBooking(result.rows[0]);
}

async function listBookings({ search, status, vehicle, date, limit = 100, offset = 0 } = {}) {
  const p = getPool();
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(`(booking_id ILIKE $${idx} OR customer_name ILIKE $${idx} OR phone ILIKE $${idx} OR pickup ILIKE $${idx} OR drop_location ILIKE $${idx})`);
  }

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  if (vehicle) {
    params.push(vehicle);
    conditions.push(`vehicle_key = $${params.length}`);
  }

  if (date) {
    params.push(date);
    conditions.push(`pickup_date = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await p.query(`SELECT COUNT(*)::int AS total FROM bookings ${whereClause}`, params);
  const total = countRes.rows[0]?.total || 0;

  params.push(Math.min(Math.max(Number(limit) || 100, 1), 250));
  const limitIdx = params.length;
  params.push(Math.max(Number(offset) || 0, 0));
  const offsetIdx = params.length;

  const rowsRes = await p.query(
    `SELECT * FROM bookings ${whereClause} ORDER BY created_at DESC LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params
  );

  const statsRes = await p.query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'Pending')::int AS pending,
      COUNT(*) FILTER (WHERE status = 'Confirmed')::int AS confirmed,
      COUNT(*) FILTER (WHERE status = 'Completed')::int AS completed,
      COUNT(*) FILTER (WHERE status = 'Cancelled')::int AS cancelled
    FROM bookings
  `);

  return {
    total,
    stats: statsRes.rows[0],
    bookings: rowsRes.rows.map(mapRowToBooking)
  };
}

async function getBookingById(bookingId) {
  const p = getPool();
  const res = await p.query('SELECT * FROM bookings WHERE booking_id = $1', [bookingId]);
  return res.rows[0] ? mapRowToBooking(res.rows[0]) : null;
}

async function updateBookingStatus(bookingId, status) {
  const p = getPool();
  const res = await p.query(
    'UPDATE bookings SET status = $1, updated_at = NOW() WHERE booking_id = $2 RETURNING *',
    [status, bookingId]
  );
  return res.rows[0] ? mapRowToBooking(res.rows[0]) : null;
}

async function deleteBooking(bookingId) {
  const p = getPool();
  const res = await p.query('DELETE FROM bookings WHERE booking_id = $1 RETURNING booking_id', [bookingId]);
  return res.rowCount > 0;
}

function mapRowToBooking(row) {
  if (!row) return null;
  const formatDate = (d) => {
    if (!d) return null;
    if (d instanceof Date) return d.toISOString().slice(0, 10);
    return String(d).slice(0, 10);
  };

  return {
    id: row.booking_id,
    bookingId: row.booking_id,
    customerName: row.customer_name,
    phone: row.phone,
    pickup: row.pickup,
    drop: row.drop_location,
    tripCategory: row.trip_category,
    tripMode: row.trip_mode,
    vehicleKey: row.vehicle_key,
    vehicleName: row.vehicle_name,
    passengers: Number(row.passengers),
    pickupDate: formatDate(row.pickup_date),
    pickupTime: row.pickup_time,
    returnDate: formatDate(row.return_date),
    distanceKm: row.distance_km ? Number(row.distance_km) : null,
    additionalRequirements: row.additional_requirements || '',
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

module.exports = {
  initDatabase,
  checkHealth,
  createBooking,
  listBookings,
  getBookingById,
  updateBookingStatus,
  deleteBooking
};
