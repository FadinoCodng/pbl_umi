import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { uploadPaymentProofMiddleware } from '../middleware/upload.js';
import { fetchStoreSettings } from '../services/catalogClient.js';

const router = Router();

function toPaymentDto(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.order_number || undefined,
    customerName: row.customer_name || undefined,
    method: row.method,
    status: row.status,
    amount: row.amount,
    proofPath: row.proof_path,
    bankName: row.bank_name,
    bankNumber: row.bank_number,
    bankHolder: row.bank_holder,
    qrisNote: row.qris_note,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at ? new Date(row.verified_at).toISOString() : null,
    verificationNote: row.verification_note,
    uploadedAt: row.uploaded_at ? new Date(row.uploaded_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Integrates bank account & QRIS information from Catalog Service.
 */
router.get('/info', async (_req, res, next) => {
  try {
    const settings = await fetchStoreSettings();
    res.json({
      storeName: settings.name,
      isOpen: settings.isOpen,
      deliveryEnabled: settings.deliveryEnabled,
      bankName: settings.bankName,
      bankNumber: settings.bankNumber,
      bankHolder: settings.bankHolder,
      qrisNote: settings.qrisNote,
    });
  } catch (err) {
    next(err);
  }
});

router.use(requireAuth);

router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.status) {
      params.push(String(req.query.status));
      conditions.push(`p.status = $${params.length}`);
    }
    if (req.query.method) {
      params.push(String(req.query.method));
      conditions.push(`p.method = $${params.length}`);
    }
    if (req.query.from) {
      params.push(new Date(String(req.query.from)));
      conditions.push(`p.created_at >= $${params.length}`);
    }
    if (req.query.to) {
      params.push(new Date(String(req.query.to)));
      conditions.push(`p.created_at <= $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT p.*, o.order_number, o.customer_name
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       ${where}
       ORDER BY p.created_at DESC`,
      params
    );
    res.json(rows.map(toPaymentDto));
  } catch (err) {
    next(err);
  }
});

router.get('/:orderId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, o.order_number, o.customer_name, o.user_id
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = $1`,
      [req.params.orderId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Data pembayaran tidak ditemukan.' });
    }
    const row = rows[0];
    if (req.user.role !== 'admin' && row.user_id !== req.user.sub) {
      return res.status(403).json({ error: 'Tidak memiliki akses ke pembayaran ini.' });
    }
    return res.json(toPaymentDto(row));
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/:orderId/proof',
  uploadPaymentProofMiddleware.single('file'),
  async (req, res, next) => {
    try {
      const { rows: orderRows } = await pool.query(
        'SELECT id, user_id FROM orders WHERE id = $1',
        [req.params.orderId]
      );
      if (orderRows.length === 0) {
        return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      }
      if (req.user.role !== 'admin' && orderRows[0].user_id !== req.user.sub) {
        return res.status(403).json({ error: 'Tidak memiliki akses ke pesanan ini.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'File bukti pembayaran wajib diunggah.' });
      }

      const proofUrl = `/uploads/${req.file.filename}`;
      const { rows } = await pool.query(
        `UPDATE payments
         SET proof_path = $1,
             status = 'waitingVerification',
             uploaded_at = NOW(),
             updated_at = NOW()
         WHERE order_id = $2
         RETURNING *`,
        [proofUrl, req.params.orderId]
      );
      await pool.query('UPDATE orders SET updated_at = NOW() WHERE id = $1', [
        req.params.orderId,
      ]);

      return res.json(toPaymentDto(rows[0]));
    } catch (err) {
      return next(err);
    }
  }
);

router.patch('/:orderId/verify', requireAdmin, async (req, res, next) => {
  try {
    const paymentStatus = String(req.body?.paymentStatus || '');
    const note = req.body?.note !== undefined ? String(req.body.note) : null;

    if (!['paid', 'rejected', 'waitingVerification', 'pending'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'Status pembayaran tidak valid.' });
    }

    const verifiedAt =
      paymentStatus === 'paid' || paymentStatus === 'rejected' ? new Date() : null;

    const { rows } = await pool.query(
      `UPDATE payments
       SET status = $1,
           verified_by = $2,
           verified_at = COALESCE($3, verified_at),
           verification_note = COALESCE($4, verification_note),
           updated_at = NOW()
       WHERE order_id = $5
       RETURNING *`,
      [paymentStatus, req.user.sub, verifiedAt, note, req.params.orderId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Data pembayaran tidak ditemukan.' });
    }
    await pool.query('UPDATE orders SET updated_at = NOW() WHERE id = $1', [
      req.params.orderId,
    ]);
    return res.json(toPaymentDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

export default router;
