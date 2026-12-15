import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:5435/order_db',
});

function parseCustomizationNames(summary) {
  const raw = String(summary || '').trim();
  if (!raw) return [];
  const parts = raw.split('•').map((part) => part.trim()).filter(Boolean);
  const ingredientSegment = parts.length >= 3 ? parts[parts.length - 1] : raw;
  return ingredientSegment
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

async function migrateLegacyOrdersIfNeeded(client) {
  const { rows: cols } = await client.query(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'orders'`
  );
  const colSet = new Set(cols.map((c) => c.column_name));
  const legacyCols = [
    'items',
    'payment_status',
    'payment_proof_path',
    'courier_id',
    'courier_name',
  ];
  const hasLegacy = legacyCols.some((c) => colSet.has(c));
  if (!hasLegacy) return;

  // Ensure zone_id exists before migrating if table predated it.
  if (!colSet.has('zone_id')) {
    await client.query(
      'ALTER TABLE orders ADD COLUMN IF NOT EXISTS zone_id TEXT REFERENCES delivery_zones(id) ON DELETE SET NULL'
    );
  }

  const selectCols = [
    'id',
    'service_type',
    'address_text',
    'zone_name',
    'delivery_fee',
    'total',
    'status',
    'payment_method',
    'created_at',
    'updated_at',
    colSet.has('items') ? 'items' : 'NULL::jsonb AS items',
    colSet.has('payment_status') ? 'payment_status' : "'pending'::text AS payment_status",
    colSet.has('payment_proof_path') ? 'payment_proof_path' : 'NULL::text AS payment_proof_path',
    colSet.has('courier_id') ? 'courier_id' : 'NULL::text AS courier_id',
    colSet.has('courier_name') ? 'courier_name' : 'NULL::text AS courier_name',
  ];

  const { rows: legacyOrders } = await client.query(
    `SELECT ${selectCols.join(', ')} FROM orders`
  );

  for (const order of legacyOrders) {
    // 1. Migrate items -> order_items + order_item_customizations
    if (Array.isArray(order.items) && order.items.length > 0) {
      const existingItems = await client.query(
        'SELECT 1 FROM order_items WHERE order_id = $1 LIMIT 1',
        [order.id]
      );
      if (existingItems.rowCount === 0) {
        for (const item of order.items) {
          const itemId = `oi-${crypto.randomUUID()}`;
          const unitPrice = Number(item.unitPrice ?? 0);
          const qty = Math.max(1, Number(item.qty ?? 1));
          const customizationSummary = String(item.customization || '');

          await client.query(
            `INSERT INTO order_items (
               id, order_id, product_id, name, image, emoji,
               variant_id, variant_name, unit_price, qty, line_total,
               note, customization_summary, service_type, created_at
             ) VALUES (
               $1, $2, $3, $4, $5, $6,
               $7, $8, $9, $10, $11,
               $12, $13, $14, $15
             )`,
            [
              itemId,
              order.id,
              String(item.productId || ''),
              String(item.name || ''),
              String(item.image || ''),
              String(item.emoji || '🍽️'),
              item.variantId ? String(item.variantId) : null,
              item.variantName ? String(item.variantName) : null,
              unitPrice,
              qty,
              unitPrice * qty,
              String(item.note || ''),
              customizationSummary,
              item.serviceType ? String(item.serviceType) : null,
              order.created_at,
            ]
          );

          const names = parseCustomizationNames(customizationSummary);
          for (const ingName of names) {
            await client.query(
              `INSERT INTO order_item_customizations (
                 id, order_item_id, ingredient_id, ingredient_name,
                 ingredient_group, unit_price, included_in_variant, created_at
               ) VALUES ($1, $2, $3, $4, 'topping', 0, FALSE, $5)`,
              [
                `oic-${crypto.randomUUID()}`,
                itemId,
                ingName.toLowerCase().replace(/\s+/g, '-'),
                ingName,
                order.created_at,
              ]
            );
          }
        }
      }
    }

    // 2. Migrate payment -> payments
    const payId = `pay-${crypto.randomUUID()}`;
    const paymentStatus = order.payment_status || (order.payment_method === 'cash' ? 'unpaid' : 'pending');
    await client.query(
      `INSERT INTO payments (
         id, order_id, method, status, amount, proof_path,
         uploaded_at, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (order_id) DO NOTHING`,
      [
        payId,
        order.id,
        order.payment_method,
        paymentStatus,
        order.total,
        order.payment_proof_path || null,
        order.payment_proof_path ? order.updated_at : null,
        order.created_at,
        order.updated_at,
      ]
    );

    // 3. Migrate delivery info -> delivery_assignments
    if (order.service_type === 'delivery' || order.courier_id) {
      let zoneId = null;
      if (order.zone_name) {
        const zRes = await client.query(
          'SELECT id FROM delivery_zones WHERE name = $1 LIMIT 1',
          [order.zone_name]
        );
        if (zRes.rowCount > 0) zoneId = zRes.rows[0].id;
      }
      if (zoneId) {
        await client.query('UPDATE orders SET zone_id = $1 WHERE id = $2 AND zone_id IS NULL', [
          zoneId,
          order.id,
        ]);
      }

      let courierPhone = null;
      if (order.courier_id) {
        const cRes = await client.query('SELECT phone FROM couriers WHERE id = $1 LIMIT 1', [
          order.courier_id,
        ]);
        if (cRes.rowCount > 0) courierPhone = cRes.rows[0].phone;
      }

      let deliveryStatus = 'assigned';
      if (order.status === 'completed') deliveryStatus = 'delivered';
      else if (order.status === 'outForDelivery') deliveryStatus = 'onTheWay';
      else if (order.status === 'cancelled' || order.status === 'rejected') deliveryStatus = 'cancelled';

      await client.query(
        `INSERT INTO delivery_assignments (
           id, order_id, courier_id, courier_name, courier_phone,
           zone_id, zone_name, delivery_fee, address_text, status,
           assigned_at, delivered_at, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (order_id) DO NOTHING`,
        [
          `del-${crypto.randomUUID()}`,
          order.id,
          order.courier_id || null,
          order.courier_name || null,
          courierPhone,
          zoneId,
          order.zone_name || null,
          order.delivery_fee || 0,
          order.address_text || '',
          deliveryStatus,
          order.courier_id ? order.updated_at : null,
          deliveryStatus === 'delivered' ? order.updated_at : null,
          order.created_at,
          order.updated_at,
        ]
      );
    }
  }

  // 4. Drop legacy columns from orders now that data has been migrated
  await client.query(`
    ALTER TABLE orders
      DROP COLUMN IF EXISTS items,
      DROP COLUMN IF EXISTS payment_status,
      DROP COLUMN IF EXISTS payment_proof_path,
      DROP COLUMN IF EXISTS courier_id,
      DROP COLUMN IF EXISTS courier_name;
  `);
}

/**
 * Initialize order_db tables and run idempotent migration if legacy columns exist.
 */
export async function initDb() {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    await migrateLegacyOrdersIfNeeded(client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
