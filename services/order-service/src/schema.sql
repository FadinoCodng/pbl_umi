-- Database Schema for Kedai Ummi Order Service (order_db)
-- Normalized relational schema with migration support from legacy JSONB/inline columns.

CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;

CREATE TABLE IF NOT EXISTS delivery_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  fee INT NOT NULL DEFAULT 0 CHECK (fee >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS couriers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  zone_id TEXT REFERENCES delivery_zones(id) ON DELETE SET NULL,
  zone_name TEXT,
  subtotal INT NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  delivery_fee INT NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total INT NOT NULL DEFAULT 0 CHECK (total >= 0),
  status TEXT NOT NULL DEFAULT 'pendingConfirmation' CHECK (
    status IN (
      'pendingConfirmation',
      'confirmed',
      'preparing',
      'readyForPickup',
      'outForDelivery',
      'completed',
      'rejected',
      'cancelled'
    )
  ),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'qris')),
  note TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT,
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  emoji TEXT NOT NULL DEFAULT '🍽️',
  variant_id TEXT,
  variant_name TEXT,
  unit_price INT NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  qty INT NOT NULL DEFAULT 1 CHECK (qty >= 1),
  line_total INT NOT NULL DEFAULT 0 CHECK (line_total >= 0),
  note TEXT NOT NULL DEFAULT '',
  customization_summary TEXT NOT NULL DEFAULT '',
  service_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_item_customizations (
  id TEXT PRIMARY KEY,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL,
  ingredient_name TEXT NOT NULL,
  ingredient_group TEXT NOT NULL DEFAULT 'topping',
  unit_price INT NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  included_in_variant BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash', 'transfer', 'qris')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'waitingVerification', 'paid', 'rejected', 'unpaid')
  ),
  amount INT NOT NULL DEFAULT 0 CHECK (amount >= 0),
  proof_path TEXT,
  bank_name TEXT,
  bank_number TEXT,
  bank_holder TEXT,
  qris_note TEXT,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  verification_note TEXT,
  uploaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS delivery_assignments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  courier_id TEXT REFERENCES couriers(id) ON DELETE SET NULL,
  courier_name TEXT,
  courier_phone TEXT,
  zone_id TEXT REFERENCES delivery_zones(id) ON DELETE SET NULL,
  zone_name TEXT,
  delivery_fee INT NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  address_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (
    status IN ('assigned', 'pickedUp', 'onTheWay', 'delivered', 'failed', 'cancelled')
  ),
  note TEXT NOT NULL DEFAULT '',
  assigned_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_order_item_customizations_item_id ON order_item_customizations(order_item_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_courier_id ON delivery_assignments(courier_id);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_status ON delivery_assignments(status);
