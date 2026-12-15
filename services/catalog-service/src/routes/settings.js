import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function toSettingsDto(row) {
  return {
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    address: row.address,
    phone: row.phone,
    isOpen: row.is_open,
    openHours: row.open_hours,
    bankName: row.bank_name,
    bankNumber: row.bank_number,
    bankHolder: row.bank_holder,
    qrisNote: row.qris_note,
    deliveryEnabled: row.delivery_enabled,
  };
}

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM store_settings WHERE id = 1');
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pengaturan toko belum tersedia.' });
    }
    return res.json(toSettingsDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM store_settings WHERE id = 1');
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Pengaturan toko belum tersedia.' });
    }
    const c = existing.rows[0];
    const { rows } = await pool.query(
      `UPDATE store_settings
       SET name = $1, tagline = $2, description = $3, address = $4, phone = $5,
           is_open = $6, open_hours = $7, bank_name = $8, bank_number = $9,
           bank_holder = $10, qris_note = $11, delivery_enabled = $12
       WHERE id = 1
       RETURNING *`,
      [
        req.body?.name !== undefined ? String(req.body.name).trim() : c.name,
        req.body?.tagline !== undefined ? String(req.body.tagline).trim() : c.tagline,
        req.body?.description !== undefined ? String(req.body.description).trim() : c.description,
        req.body?.address !== undefined ? String(req.body.address).trim() : c.address,
        req.body?.phone !== undefined ? String(req.body.phone).trim() : c.phone,
        req.body?.isOpen !== undefined ? Boolean(req.body.isOpen) : c.is_open,
        req.body?.openHours !== undefined ? String(req.body.openHours).trim() : c.open_hours,
        req.body?.bankName !== undefined ? String(req.body.bankName).trim() : c.bank_name,
        req.body?.bankNumber !== undefined ? String(req.body.bankNumber).trim() : c.bank_number,
        req.body?.bankHolder !== undefined ? String(req.body.bankHolder).trim() : c.bank_holder,
        req.body?.qrisNote !== undefined ? String(req.body.qrisNote).trim() : c.qris_note,
        req.body?.deliveryEnabled !== undefined ? Boolean(req.body.deliveryEnabled) : c.delivery_enabled,
      ]
    );
    return res.json(toSettingsDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

export default router;
