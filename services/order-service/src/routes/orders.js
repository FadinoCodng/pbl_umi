import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `${req.params.id}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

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

function toOrderDto(row) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    serviceType: row.service_type,
    tableCode: row.table_code,
    addressText: row.address_text,
    zoneName: row.zone_name,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    total: row.total,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentProofPath: row.payment_proof_path,
    courierId: row.courier_id,
    courierName: row.courier_name,
    note: row.note,
    rejectionReason: row.rejection_reason,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
  };
}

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
      conditions.push(`user_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(String(req.query.status));
      conditions.push(`status = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC`,
      params
    );
    res.json(rows.map(toOrderDto));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [
      req.params.id,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    const order = rows[0];
    if (req.user.role !== 'admin' && order.user_id !== req.user.sub) {
      return res.status(403).json({ error: 'Tidak memiliki akses ke pesanan ini.' });
    }
    return res.json(toOrderDto(order));
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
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

    const items = rawItems.map((item) => ({
      productId: String(item.productId || ''),
      name: String(item.name || ''),
      image: String(item.image || ''),
      emoji: String(item.emoji || '🍽️'),
      variantName: item.variantName ? String(item.variantName) : null,
      unitPrice: Number(item.unitPrice ?? 0),
      qty: Math.max(1, Number(item.qty ?? 1)),
      note: String(item.note || ''),
      customization: String(item.customization || ''),
      serviceType: item.serviceType ? String(item.serviceType) : null,
    }));

    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);

    let deliveryFee = 0;
    let zoneName = null;
    if (serviceType === 'delivery') {
      const zoneId = String(req.body?.zoneId || '');
      if (!zoneId || !req.body?.addressText) {
        return res.status(400).json({
          error: 'Alamat dan zona pengiriman wajib dipilih untuk layanan delivery.',
        });
      }
      const zoneRes = await pool.query(
        'SELECT name, fee FROM delivery_zones WHERE id = $1 AND active = TRUE',
        [zoneId]
      );
      if (zoneRes.rowCount === 0) {
        return res.status(400).json({ error: 'Zona pengiriman tidak valid atau nonaktif.' });
      }
      deliveryFee = zoneRes.rows[0].fee;
      zoneName = zoneRes.rows[0].name;
    }

    const tableCode =
      serviceType === 'dineIn' ? String(req.body?.tableCode || '').trim() : null;
    if (serviceType === 'dineIn' && !tableCode) {
      return res.status(400).json({ error: 'Kode meja wajib diisi untuk dine-in.' });
    }

    const seqRes = await pool.query("SELECT nextval('order_number_seq')::int AS seq");
    const now = new Date();
    const id = `order-${crypto.randomUUID()}`;
    const orderNumber = formatOrderNumber(now, seqRes.rows[0].seq);
    const total = subtotal + deliveryFee;
    const paymentStatus = paymentMethod === 'cash' ? 'unpaid' : 'pending';
    const timeline = [
      { status: 'pendingConfirmation', at: now.toISOString(), note: '' },
    ];

    const { rows } = await pool.query(
      `INSERT INTO orders (
         id, order_number, user_id, customer_name, customer_phone,
         service_type, table_code, address_text, zone_name, items,
         subtotal, delivery_fee, total, status, payment_method, payment_status,
         note, timeline, created_at, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb,
         $11, $12, $13, 'pendingConfirmation', $14, $15,
         $16, $17::jsonb, $18, $18
       ) RETURNING *`,
      [
        id,
        orderNumber,
        req.user.sub,
        String(req.body?.customerName || req.user.name || 'Pelanggan'),
        String(req.body?.customerPhone || req.user.phone || ''),
        serviceType,
        tableCode,
        serviceType === 'delivery' ? String(req.body.addressText) : null,
        zoneName,
        JSON.stringify(items),
        subtotal,
        deliveryFee,
        total,
        paymentMethod,
        paymentStatus,
        String(req.body?.note || ''),
        JSON.stringify(timeline),
        now,
      ]
    );

    return res.status(201).json(toOrderDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/payment-proof', upload.single('file'), async (req, res, next) => {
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
    const { rows } = await pool.query(
      `UPDATE orders
       SET payment_proof_path = $1, payment_status = 'waitingVerification', updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [proofUrl, req.params.id]
    );
    return res.json(toOrderDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const nextStatus = String(req.body?.status || '');
    const note = String(req.body?.note || '');
    const rejectionReason = req.body?.rejectionReason
      ? String(req.body.rejectionReason)
      : null;
    const courierId = req.body?.courierId
      ? String(req.body.courierId).trim()
      : null;

    const existing = await pool.query('SELECT * FROM orders WHERE id = $1', [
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

    let assignedCourierId = current.courier_id;
    let assignedCourierName = current.courier_name;
    if (courierId) {
      const courierRes = await pool.query(
        'SELECT id, name FROM couriers WHERE id = $1 AND active = TRUE',
        [courierId]
      );
      if (courierRes.rowCount === 0) {
        return res.status(404).json({ error: 'Kurir tidak ditemukan atau nonaktif.' });
      }
      assignedCourierId = courierRes.rows[0].id;
      assignedCourierName = courierRes.rows[0].name;
    }

    const now = new Date();
    const timeline = [
      ...(Array.isArray(current.timeline) ? current.timeline : []),
      { status: nextStatus, at: now.toISOString(), note },
    ];

    const nextPaymentStatus =
      nextStatus === 'completed' && current.payment_method === 'cash'
        ? 'paid'
        : current.payment_status;

    const { rows } = await pool.query(
      `UPDATE orders
       SET status = $1,
           payment_status = $2,
           rejection_reason = COALESCE($3, rejection_reason),
           courier_id = $4,
           courier_name = $5,
           timeline = $6::jsonb,
           updated_at = $7
       WHERE id = $8
       RETURNING *`,
      [
        nextStatus,
        nextPaymentStatus,
        rejectionReason,
        assignedCourierId,
        assignedCourierName,
        JSON.stringify(timeline),
        now,
        req.params.id,
      ]
    );
    return res.json(toOrderDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/payment', requireAdmin, async (req, res, next) => {
  try {
    const paymentStatus = String(req.body?.paymentStatus || '');
    if (!['paid', 'rejected', 'waitingVerification', 'pending'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Status pembayaran tidak valid.' });
    }

    const { rows } = await pool.query(
      `UPDATE orders
       SET payment_status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [paymentStatus, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    return res.json(toOrderDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/courier', requireAdmin, async (req, res, next) => {
  try {
    const courierId = String(req.body?.courierId || '').trim();
    if (!courierId) {
      return res.status(400).json({ error: 'courierId wajib diisi.' });
    }
    const courierRes = await pool.query(
      'SELECT id, name FROM couriers WHERE id = $1 AND active = TRUE',
      [courierId]
    );
    if (courierRes.rowCount === 0) {
      return res.status(404).json({ error: 'Kurir tidak ditemukan atau nonaktif.' });
    }

    const courier = courierRes.rows[0];
    const { rows } = await pool.query(
      `UPDATE orders
       SET courier_id = $1, courier_name = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [courier.id, courier.name, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    return res.json(toOrderDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM orders WHERE id = $1', [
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

    const { rows } = await pool.query(
      `UPDATE orders
       SET status = 'cancelled', timeline = $1::jsonb, updated_at = $2
       WHERE id = $3
       RETURNING *`,
      [JSON.stringify(timeline), now, req.params.id]
    );
    return res.json(toOrderDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

export default router;
