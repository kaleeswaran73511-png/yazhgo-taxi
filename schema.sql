-- ============================================================================
-- YazhGo Taxi — PostgreSQL Database Schema (Supabase / Neon / Render Postgres)
-- ============================================================================

CREATE TABLE IF NOT EXISTS bookings (
  id                BIGSERIAL PRIMARY KEY,
  booking_id        VARCHAR(32) NOT NULL UNIQUE,
  customer_name     VARCHAR(120) NOT NULL,
  phone             VARCHAR(15) NOT NULL,
  pickup            VARCHAR(255) NOT NULL,
  drop_location     VARCHAR(255) NOT NULL,
  trip_category     VARCHAR(32) NOT NULL CHECK (trip_category IN ('local', 'outstation', 'luxury')),
  trip_mode         VARCHAR(32) NOT NULL CHECK (trip_mode IN ('one-way', 'round-trip')),
  vehicle_key       VARCHAR(32) NOT NULL CHECK (vehicle_key IN ('sedan', 'suv', 'crysta')),
  vehicle_name      VARCHAR(120) NOT NULL,
  passengers        INTEGER NOT NULL CHECK (passengers >= 1 AND passengers <= 20),
  pickup_date       DATE NOT NULL,
  pickup_time       VARCHAR(16) NOT NULL,
  return_date       DATE NULL,
  distance_km       INTEGER NOT NULL CHECK (distance_km > 0),
  applied_rate      INTEGER NOT NULL CHECK (applied_rate > 0),
  billable_km       INTEGER NOT NULL CHECK (billable_km > 0),
  total_fare        INTEGER NOT NULL CHECK (total_fare > 0),
  status            VARCHAR(24) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Completed', 'Cancelled')),
  telegram_notified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_booking_id ON bookings (booking_id);
CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings (phone);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (status);
CREATE INDEX IF NOT EXISTS idx_bookings_pickup_date ON bookings (pickup_date);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON bookings (created_at DESC);
