import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { uploadPaymentProofMiddleware } from '../middleware/upload.js';
import {
  fetchActiveTables,
  fetchCategories,
  fetchProductById,
  fetchStoreSettings,
} from '../services/catalogClient.js';
import {
  findOrderById,
  hydrateOrders,
  syncCourierAvailability,
} from '../services/orderRepository.js';
import { calculateItemPricing } from '../services/pricingService.js';

const router = Router();

const ALLOWED_TRANSITIONS = {
  pendingConfirmation: ['confirmed', 'rejected'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['readyForPickup', 'outForDelivery', 'cancelled'],
  readyForPickup: ['completed'],
  outForDelivery: ['completed'],
  completed: [],
  rejected: [],
  cancelled: [],
};

function formatOrderNumber(date, counter) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `KU-${year}${month}${day}-${String(counter).padStart(4, '0')}`;
}

router.get('/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', service: 'order-service' });
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role !== 'admin') {
      params.push(req.user.sub);
      conditions.push(`o.user_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(String(req.query.status));
      conditions.push(`o.status = $${params.length}`);
    }
    if (req.query.serviceType) {
      params.push(String(req.query.serviceType));
      conditions.push(`o.service_type = $${params.length}`);
    }
    if (req.query.paymentStatus) {
      params.push(String(req.query.paymentStatus));
      conditions.push(`p.status = $${params.length}`);
    }
    if (req.query.from) {
      params.push(new Date(String(req.query.from)));
      conditions.push(`o.created_at >= $${params.length}`);
    }
    if (req.query.to) {
      params.push(new Date(String(req.query.to)));
      conditions.push(`o.created_at <= $${params.length}`);
    }
    if (req.query.q) {
      params.push(`%${String(req.query.q).trim().toLowerCase()}%`);
      conditions.push(
        `(LOWER(o.order_number) LIKE $${params.length} OR LOWER(o.customer_name) LIKE $${params.length})`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT o.*
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       ${where}
       ORDER BY o.created_at DESC`,
      params
    );
    res.json(await hydrateOrders(rows));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await findOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    if (req.user.role !== 'admin' && order.userId !== req.user.sub) {
      return res.status(403).json({ error: 'Tidak memiliki akses ke pesanan ini.' });
    }
    return res.json(order);
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const serviceType = String(req.body?.serviceType || '');
    const paymentMethod = String(req.body?.paymentMethod || '');
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!['dineIn', 'takeaway', 'delivery'].includes(serviceType)) {
      return res.status(400).json({ error: 'Jenis layanan tidak valid.' });
    }
    if (!['cash', 'transfer', 'qris'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
    }
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Keranjang pesanan tidak boleh kosong.' });
    }

    // 1. Validate dine-in table against Catalog Service
    const tableCode =
      serviceType === 'dineIn' ? String(req.body?.tableCode || '').trim() : null;
    if (serviceType === 'dineIn') {
      if (!tableCode) {
        return res.status(400).json({ error: 'Kode meja wajib diisi untuk dine-in.' });
      }
      const tables = await fetchActiveTables();
      const validTable = tables.some(
        (t) => String(t.code || '').toUpperCase() === tableCode.toUpperCase()
      );
      if (!validTable) {
        return res.status(400).json({ error: 'Kode meja tidak ditemukan atau nonaktif.' });
      }
    }

    // 2. Fetch catalog categories & validate each product + compute Racik Pesanan pricing
    const categories = await fetchCategories();
    const categoryById = new Map(categories.map((c) => [c.id, c.name]));

    const productCache = new Map();
    const resolvedItems = [];
    for (const rawItem of rawItems) {
      const productId = String(rawItem.productId || '').trim();
      if (!productId) {
        return res.status(400).json({ error: 'productId wajib diisi untuk setiap item.' });
      }
      let product = productCache.get(productId);
      if (product === undefined) {
        product = await fetchProductById(productId);
        productCache.set(productId, product);
      }
      if (!product) {
        return res.status(400).json({ error: `Produk ${productId} tidak ditemukan.` });
      }
      if (product.available === false) {
        return res.status(400).json({
          error: `Produk "${product.name}" sedang tidak tersedia.`,
        });
      }
      const categoryName = categoryById.get(product.categoryId) || '';
      resolvedItems.push(calculateItemPricing({ rawItem, product, categoryName }));
    }

    // 3. Snapshot bank / QRIS info from Catalog Service when non-cash
    let storeSettings = null;
    if (paymentMethod === 'transfer' || paymentMethod === 'qris') {
      storeSettings = await fetchStoreSettings();
    }

    // 4. Validate delivery zone & address
    let deliveryFee = 0;
    let zoneId = null;
    let zoneName = null;
    const addressText =
      serviceType === 'delivery' ? String(req.body?.addressText || '').trim() : null;

    if (serviceType === 'delivery') {
      zoneId = String(req.body?.zoneId || '').trim();
      if (!zoneId || !addressText) {
        return res.status(400).json({
          error: 'Alamat dan zona pengiriman wajib dipilih untuk layanan delivery.',
        });
      }
      const zoneRes = await pool.query(
        'SELECT id, name, fee FROM delivery_zones WHERE id = $1 AND active = TRUE',
        [zoneId]
      );
      if (zoneRes.rowCount === 0) {
        return res.status(400).json({ error: 'Zona pengiriman tidak valid atau nonaktif.' });
      }
      deliveryFee = zoneRes.rows[0].fee;
      zoneName = zoneRes.rows[0].name;
    }

    const subtotal = resolvedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const total = subtotal + deliveryFee;
    const paymentStatus = paymentMethod === 'cash' ? 'unpaid' : 'pending';
    const now = new Date();
    const orderId = `order-${crypto.randomUUID()}`;
    const timeline = [
      { status: 'pendingConfirmation', at: now.toISOString(), note: '' },
    ];

    await client.query('BEGIN');
    inTransaction = true;

    const seqRes = await client.query("SELECT nextval('order_number_seq')::int AS seq");
    const orderNumber = formatOrderNumber(now, seqRes.rows[0].seq);

    await client.query(
      `INSERT INTO orders (
         id, order_number, user_id, customer_name, customer_phone,
         service_type, table_code, address_text, zone_id, zone_name,
         subtotal, delivery_fee, total, status, payment_method,
         note, timeline, created_at, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9, $10,
         $11, $12, $13, 'pendingConfirmation', $14,
         $15, $16::jsonb, $17, $17
       )`,
      [
        orderId,
        orderNumber,
        req.user.sub,
        String(req.body?.customerName || req.user.name || 'Pelanggan'),
        String(req.body?.customerPhone || req.user.phone || ''),
        serviceType,
        tableCode,
        addressText,
        zoneId,
        zoneName,
        subtotal,
        deliveryFee,
        total,
        paymentMethod,
        String(req.body?.note || ''),
        JSON.stringify(timeline),
        now,
      ]
    );

    for (const item of resolvedItems) {
      const orderItemId = `oi-${crypto.randomUUID()}`;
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
          orderItemId,
          orderId,
          item.productId,
          item.name,
          item.image,
          item.emoji,
          item.variantId,
          item.variantName,
          item.unitPrice,
          item.qty,
          item.lineTotal,
          item.note,
          item.customizationSummary,
          item.serviceType || serviceType,
          now,
        ]
      );

      for (const c of item.customizations) {
        await client.query(
          `INSERT INTO order_item_customizations (
             id, order_item_id, ingredient_id, ingredient_name,
             ingredient_group, unit_price, included_in_variant, created_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            `oic-${crypto.randomUUID()}`,
            orderItemId,
            c.ingredientId,
            c.ingredientName,
            c.ingredientGroup,
            c.unitPrice,
            c.includedInVariant,
            now,
          ]
        );
      }
    }

    await client.query(
      `INSERT INTO payments (
         id, order_id, method, status, amount,
         bank_name, bank_number, bank_holder, qris_note,
         created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)`,
      [
        `pay-${crypto.randomUUID()}`,
        orderId,
        paymentMethod,
        paymentStatus,
        total,
        paymentMethod === 'transfer' ? storeSettings?.bankName || null : null,
        paymentMethod === 'transfer' ? storeSettings?.bankNumber || null : null,
        paymentMethod === 'transfer' ? storeSettings?.bankHolder || null : null,
        paymentMethod === 'qris' ? storeSettings?.qrisNote || null : null,
        now,
      ]
    );

    if (serviceType === 'delivery') {
      await client.query(
        `INSERT INTO delivery_assignments (
           id, order_id, zone_id, zone_name, delivery_fee, address_text,
           status, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, 'assigned', $7, $7)`,
        [
          `del-${crypto.randomUUID()}`,
          orderId,
          zoneId,
          zoneName,
          deliveryFee,
          addressText,
          now,
        ]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;

    const createdOrder = await findOrderById(orderId);
    return res.status(201).json(createdOrder);
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK');
    }
    return next(err);
  } finally {
    client.release();
  }
});

router.post(
  '/:id/payment-proof',
  uploadPaymentProofMiddleware.single('file'),
  async (req, res, next) => {
    try {
      const existing = await pool.query('SELECT * FROM orders WHERE id = $1', [
        req.params.id,
      ]);
      if (existing.rowCount === 0) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      const order = existing.rows[0];
      if (req.user.role !== 'admin' && order.user_id !== req.user.sub) {
        return res.status(403).json({ error: 'Tidak memiliki akses ke pesanan ini.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'File bukti pembayaran wajib diunggah.' });
      }

      const proofUrl = `/uploads/${req.file.filename}`;
      await pool.query(
        `UPDATE payments
         SET proof_path = $1,
             status = 'waitingVerification',
             uploaded_at = NOW(),
             updated_at = NOW()
         WHERE order_id = $2`,
        [proofUrl, req.params.id]
      );
      await pool.query('UPDATE orders SET updated_at = NOW() WHERE id = $1', [
        req.params.id,
      ]);

      return res.json(await findOrderById(req.params.id));
    } catch (err) {
      return next(err);
    }
  }
);

router.patch('/:id/status', requireAdmin, async (req, res, next) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const nextStatus = String(req.body?.status || '');
    const note = String(req.body?.note || '');
    const rejectionReason = req.body?.rejectionReason
      ? String(req.body.rejectionReason)
      : null;
    const courierId = req.body?.courierId
      ? String(req.body.courierId).trim()
      : null;

    const existing = await client.query('SELECT * FROM orders WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    const current = existing.rows[0];
    const allowed = ALLOWED_TRANSITIONS[current.status] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        error: `Transisi status dari ${current.status} ke ${nextStatus} tidak diizinkan.`,
      });
    }
    if (
      nextStatus === 'outForDelivery' &&
      current.service_type !== 'delivery'
    ) {
      return res
        .status(400)
        .json({ error: 'Status outForDelivery hanya untuk layanan delivery.' });
    }
    if (
      nextStatus === 'readyForPickup' &&
      current.service_type === 'delivery'
    ) {
      return res
        .status(400)
        .json({ error: 'Layanan delivery tidak menggunakan status readyForPickup.' });
    }

    await client.query('BEGIN');
    inTransaction = true;

    let deliveryRow = null;
    if (current.service_type === 'delivery') {
      const dRes = await client.query(
        'SELECT * FROM delivery_assignments WHERE order_id = $1',
        [req.params.id]
      );
      deliveryRow = dRes.rows[0] || null;
    }

    let previousCourierId = deliveryRow?.courier_id || null;
    let activeCourierId = previousCourierId;

    if (courierId) {
      const courierRes = await client.query(
        'SELECT id, name, phone, active, available FROM couriers WHERE id = $1 AND active = TRUE',
        [courierId]
      );
      if (courierRes.rowCount === 0) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(404).json({ error: 'Kurir tidak ditemukan atau nonaktif.' });
      }
      const courier = courierRes.rows[0];
      if (!courier.available && courier.id !== previousCourierId) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(400).json({ error: 'Kurir sedang mengantar pesanan lain.' });
      }
      activeCourierId = courier.id;

      await client.query(
        `INSERT INTO delivery_assignments (
           id, order_id, courier_id, courier_name, courier_phone,
           zone_id, zone_name, delivery_fee, address_text, status,
           assigned_at, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'assigned', NOW(), NOW(), NOW())
         ON CONFLICT (order_id) DO UPDATE SET
           courier_id = EXCLUDED.courier_id,
           courier_name = EXCLUDED.courier_name,
           courier_phone = EXCLUDED.courier_phone,
           assigned_at = COALESCE(delivery_assignments.assigned_at, NOW()),
           updated_at = NOW()`,
        [
          `del-${crypto.randomUUID()}`,
          req.params.id,
          courier.id,
          courier.name,
          courier.phone,
          current.zone_id,
          current.zone_name,
          current.delivery_fee,
          current.address_text || '',
        ]
      );
    }

    const now = new Date();
    const timeline = [
      ...(Array.isArray(current.timeline) ? current.timeline : []),
      { status: nextStatus, at: now.toISOString(), note },
    ];

    await client.query(
      `UPDATE orders
       SET status = $1,
           rejection_reason = COALESCE($2, rejection_reason),
           timeline = $3::jsonb,
           updated_at = $4
       WHERE id = $5`,
      [nextStatus, rejectionReason, JSON.stringify(timeline), now, req.params.id]
    );

    if (nextStatus === 'completed' && current.payment_method === 'cash') {
      await client.query(
        `UPDATE payments
         SET status = 'paid',
             verified_by = COALESCE(verified_by, $1),
             verified_at = COALESCE(verified_at, $2),
             updated_at = $2
         WHERE order_id = $3`,
        [req.user.sub, now, req.params.id]
      );
    }

    if (current.service_type === 'delivery') {
      if (nextStatus === 'outForDelivery') {
        await client.query(
          `UPDATE delivery_assignments
           SET status = 'onTheWay',
               picked_up_at = COALESCE(picked_up_at, $1),
               updated_at = $1
           WHERE order_id = $2`,
          [now, req.params.id]
        );
      } else if (nextStatus === 'completed') {
        await client.query(
          `UPDATE delivery_assignments
           SET status = 'delivered',
               delivered_at = COALESCE(delivered_at, $1),
               updated_at = $1
           WHERE order_id = $2`,
          [now, req.params.id]
        );
      } else if (nextStatus === 'cancelled' || nextStatus === 'rejected') {
        await client.query(
          `UPDATE delivery_assignments
           SET status = 'cancelled',
               updated_at = $1
           WHERE order_id = $2`,
          [now, req.params.id]
        );
      }
    }

    if (previousCourierId && previousCourierId !== activeCourierId) {
      await syncCourierAvailability(previousCourierId, client);
    }
    if (activeCourierId) {
      await syncCourierAvailability(activeCourierId, client);
    }

    await client.query('COMMIT');
    inTransaction = false;

    return res.json(await findOrderById(req.params.id));
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK');
    }
    return next(err);
  } finally {
    client.release();
  }
});

router.patch('/:id/payment', requireAdmin, async (req, res, next) => {
  try {
    const paymentStatus = String(req.body?.paymentStatus || '');
    const note = req.body?.note !== undefined ? String(req.body.note) : null;

    if (!['paid', 'rejected', 'waitingVerification', 'pending'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Status pembayaran tidak valid.' });
    }

    const verifiedAt =
      paymentStatus === 'paid' || paymentStatus === 'rejected' ? new Date() : null;

    const { rowCount } = await pool.query(
      `UPDATE payments
       SET status = $1,
           verified_by = $2,
           verified_at = COALESCE($3, verified_at),
           verification_note = COALESCE($4, verification_note),
           updated_at = NOW()
       WHERE order_id = $5`,
      [paymentStatus, req.user.sub, verifiedAt, note, req.params.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    await pool.query('UPDATE orders SET updated_at = NOW() WHERE id = $1', [
      req.params.id,
    ]);
    return res.json(await findOrderById(req.params.id));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/courier', requireAdmin, async (req, res, next) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const courierId = String(req.body?.courierId || '').trim();
    if (!courierId) {
      return res.status(400).json({ error: 'courierId wajib diisi.' });
    }

    const orderRes = await client.query('SELECT * FROM orders WHERE id = $1', [
      req.params.id,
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
      [req.params.id]
    );
    const previousCourierId = existingDel.rows[0]?.courier_id || null;

    if (!courier.available && courier.id !== previousCourierId) {
      return res.status(400).json({ error: 'Kurir sedang mengantar pesanan lain.' });
    }

    await client.query('BEGIN');
    inTransaction = true;

    await client.query(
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
         updated_at = NOW()`,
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

    return res.json(await findOrderById(order.id));
  } catch (err) {
    if (inTransaction) {
      await client.query('ROLLBACK');
    }
    return next(err);
  } finally {
    client.release();
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const existing = await client.query('SELECT * FROM orders WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    const current = existing.rows[0];
    if (req.user.role !== 'admin' && current.user_id !== req.user.sub) {
      return res.status(403).json({ error: 'Tidak memiliki akses ke pesanan ini.' });
    }
    if (current.status !== 'pendingConfirmation') {
      return res.status(400).json({
        error: 'Pesanan hanya dapat dibatalkan saat masih menunggu konfirmasi.',
      });
    }

    const now = new Date();
    const timeline = [
      ...(Array.isArray(current.timeline) ? current.timeline : []),
      {
        status: 'cancelled',
        at: now.toISOString(),
        note: String(req.body?.note || 'Dibatalkan oleh pelanggan.'),
      },
    ];

    await client.query('BEGIN');
    inTransaction = true;

    await client.query(
      `UPDATE orders
       SET status = 'cancelled', timeline = $1::jsonb, updated_at = $2
       WHERE id = $3`,
      [JSON.stringify(timeline), now, req.params.id]
    );

    if (current.service_type === 'delivery') {
      const delRes = await client.query(
        `UPDATE delivery_assignments
         SET status = 'cancelled', updated_at = $1
         WHERE order_id = $2
         RETURNING courier_id`,
        [now, req.params.id]
      );
      if (delRes.rows[0]?.courier_id) {
        await syncCourierAvailability(delRes.rows[0].courier_id, client);
      }
    }

    await client.query('COMMIT');
    inTransaction = false;

    return res.json(await findOrderById(req.params.id));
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
