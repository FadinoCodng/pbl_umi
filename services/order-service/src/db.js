import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:5435/order_db',
});

/**
 * Initialize order_db tables and sequence idempotently.
 */
export async function initDb() {
  await pool.query(`
    CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;

    CREATE TABLE IF NOT EXISTS delivery_zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      fee INT NOT NULL DEFAULT 0,
      active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS couriers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      available BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      service_type TEXT NOT NULL CHECK (service_type IN ('dineIn', 'takeaway', 'delivery')),
      table_code TEXT,
      address_text TEXT,
      zone_name TEXT,
      items JSONB NOT NULL,
      subtotal INT NOT NULL DEFAULT 0,
      delivery_fee INT NOT NULL DEFAULT 0,
      total INT NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pendingConfirmation',
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'qris')),
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payment_proof_path TEXT,
      courier_id TEXT,
      courier_name TEXT,
      note TEXT NOT NULL DEFAULT '',
      rejection_reason TEXT,
      timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
  `);
}
