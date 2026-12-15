import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { syncCourierAvailability } from '../services/orderRepository.js';

const router = Router();

const VALID_DELIVERY_STATUSES = [
  'assigned',
  'pickedUp',
  'onTheWay',
  'delivered',
  'failed',
  'cancelled',
];

function toDeliveryDto(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.order_number || undefined,
    orderStatus: row.order_status || undefined,
    customerName: row.customer_name || undefined,
    customerPhone: row.customer_phone || undefined,
    courierId: row.courier_id,
    courierName: row.courier_name,
    courierPhone: row.courier_phone,
    zoneId: row.zone_id,
    zoneName: row.zone_name,
    deliveryFee: row.delivery_fee,
    addressText: row.address_text,
    status: row.status,
    note: row.note,
    assignedAt: row.assigned_at ? new Date(row.assigned_at).toISOString() : null,
    pickedUpAt: row.picked_up_at ? new Date(row.picked_up_at).toISOString() : null,
    deliveredAt: row.delivered_at ? new Date(row.delivered_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

router.use(requireAuth);

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.status) {
      params.push(String(req.query.status));
      conditions.push(`da.status = $${params.length}`);
    }
    if (req.query.courierId) {
      params.push(String(req.query.courierId));
      conditions.push(`da.courier_id = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT da.*, o.order_number, o.status AS order_status, o.customer_name, o.customer_phone
       FROM delivery_assignments da
       JOIN orders o ON o.id = da.order_id
       ${where}
       ORDER BY da.created_at DESC`,
      params
    );
    res.json(rows.map(toDeliveryDto));
  } catch (err) {
    next(err);
  }
});

router.get('/:orderId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT da.*, o.order_number, o.status AS order_status,
              o.customer_name, o.customer_phone, o.user_id
       FROM delivery_assignments da
       JOIN orders o ON o.id = da.order_id
       WHERE da.order_id = $1`,
      [req.params.orderId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Data pengiriman tidak ditemukan.' });
    }
    const row = rows[0];
    if (req.user.role !== 'admin' && row.user_id !== req.user.sub) {
      return res.status(403).json({ error: 'Tidak memiliki akses ke pengiriman ini.' });
    }
    return res.json(toDeliveryDto(row));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:orderId/assign', requireAdmin, async (req, res, next) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const courierId = String(req.body?.courierId || '').trim();
    if (!courierId) {
      return res.status(400).json({ error: 'courierId wajib diisi.' });
    }

    const orderRes = await client.query('SELECT * FROM orders WHERE id = $1', [
      req.params.orderId,
    ]);
    if (orderRes.rowCount === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    const order = orderRes.rows[0];
    if (order.service_type !== 'delivery') {
      return res
        .status(400)
        .json({ error: 'Penugasan kurir hanya untuk pesanan delivery.' });
    }

    const courierRes = await client.query(
      'SELECT id, name, phone, active, available FROM couriers WHERE id = $1 AND active = TRUE',
      [courierId]
    );
    if (courierRes.rowCount === 0) {
      return res.status(404).json({ error: 'Kurir tidak ditemukan atau nonaktif.' });
    }
    const courier = courierRes.rows[0];

    const existingDel = await client.query(
      'SELECT courier_id FROM delivery_assignments WHERE order_id = $1',
      [req.params.orderId]
    );
    const previousCourierId = existingDel.rows[0]?.courier_id || null;

    if (!courier.available && courier.id !== previousCourierId) {
      return res.status(400).json({ error: 'Kurir sedang mengantar pesanan lain.' });
    }

    await client.query('BEGIN');
    inTransaction = true;

    const { rows } = await client.query(
      `INSERT INTO delivery_assignments (
         id, order_id, courier_id, courier_name, courier_phone,
         zone_id, zone_name, delivery_fee, address_text, status,
         assigned_at, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'assigned', NOW(), NOW(), NOW())
       ON CONFLICT (order_id) DO UPDATE SET
         courier_id = EXCLUDED.courier_id,
         courier_name = EXCLUDED.courier_name,
         courier_phone = EXCLUDED.courier_phone,
         assigned_at = NOW(),
         updated_at = NOW()
       RETURNING *`,
      [
        `del-${crypto.randomUUID()}`,
        order.id,
        courier.id,
        courier.name,
        courier.phone,
        order.zone_id,
        order.zone_name,
        order.delivery_fee,
        order.address_text || '',
      ]
    );
    await client.query('UPDATE orders SET updated_at = NOW() WHERE id = $1', [
      order.id,
    ]);

    if (previousCourierId && previousCourierId !== courier.id) {
      await syncCourierAvailability(previousCourierId, client);
    }
    await syncCourierAvailability(courier.id, client);

    await client.query('COMMIT');
    inTransaction = false;

    return res.json(toDeliveryDto(rows[0]));
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK');
    }
    return next(err);
  } finally {
    client.release();
  }
});

router.patch('/:orderId/status', requireAdmin, async (req, res, next) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const nextStatus = String(req.body?.status || '');
    const note = req.body?.note !== undefined ? String(req.body.note) : null;

    if (!VALID_DELIVERY_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Status pengiriman tidak valid.' });
    }

    const delRes = await client.query(
      'SELECT * FROM delivery_assignments WHERE order_id = $1',
      [req.params.orderId]
    );
    if (delRes.rowCount === 0) {
      return res.status(404).json({ error: 'Data pengiriman tidak ditemukan.' });
    }
    const assignment = delRes.rows[0];
    if (
      (nextStatus === 'pickedUp' || nextStatus === 'onTheWay') &&
      !assignment.courier_id
    ) {
      return res.status(400).json({
        error: 'Kurir harus ditugaskan terlebih dahulu sebelum memulai pengantaran.',
      });
    }

    const orderRes = await client.query('SELECT * FROM orders WHERE id = $1', [
      req.params.orderId,
    ]);
    const order = orderRes.rows[0];
    const now = new Date();

    await client.query('BEGIN');
    inTransaction = true;

    const { rows } = await client.query(
      `UPDATE delivery_assignments
       SET status = $1,
           note = COALESCE($2, note),
           picked_up_at = CASE WHEN $1 IN ('pickedUp', 'onTheWay') THEN COALESCE(picked_up_at, $3) ELSE picked_up_at END,
           delivered_at = CASE WHEN $1 = 'delivered' THEN COALESCE(delivered_at, $3) ELSE delivered_at END,
           updated_at = $3
       WHERE order_id = $4
       RETURNING *`,
      [nextStatus, note, now, req.params.orderId]
    );

    // Sync order status with delivery status when appropriate
    if (
      (nextStatus === 'pickedUp' || nextStatus === 'onTheWay') &&
      order &&
      ['confirmed', 'preparing'].includes(order.status)
    ) {
      const timeline = [
        ...(Array.isArray(order.timeline) ? order.timeline : []),
        {
          status: 'outForDelivery',
          at: now.toISOString(),
          note: note || `Diantar oleh ${assignment.courier_name || 'kurir'}`,
        },
      ];
      await client.query(
        `UPDATE orders
         SET status = 'outForDelivery', timeline = $1::jsonb, updated_at = $2
         WHERE id = $3`,
        [JSON.stringify(timeline), now, order.id]
      );
    } else if (
      nextStatus === 'delivered' &&
      order &&
      order.status === 'outForDelivery'
    ) {
      const timeline = [
        ...(Array.isArray(order.timeline) ? order.timeline : []),
        {
          status: 'completed',
          at: now.toISOString(),
          note: note || 'Pesanan telah diterima pelanggan.',
        },
      ];
      await client.query(
        `UPDATE orders
         SET status = 'completed', timeline = $1::jsonb, updated_at = $2
         WHERE id = $3`,
        [JSON.stringify(timeline), now, order.id]
      );
      if (order.payment_method === 'cash') {
        await client.query(
          `UPDATE payments
           SET status = 'paid',
               verified_by = COALESCE(verified_by, $1),
               verified_at = COALESCE(verified_at, $2),
               updated_at = $2
           WHERE order_id = $3`,
          [req.user.sub, now, order.id]
        );
      }
    }

    if (assignment.courier_id) {
      await syncCourierAvailability(assignment.courier_id, client);
    }

    await client.query('COMMIT');
    inTransaction = false;

    return res.json(toDeliveryDto(rows[0]));
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK');
    }
    return next(err);
  } finally {
    client.release();
  }
});

export default router;
