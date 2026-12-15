import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function toAddressDto(row) {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    recipient: row.recipient,
    phone: row.phone,
    detail: row.detail,
    zoneId: row.zone_id,
    isPrimary: row.is_primary,
  };
}

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, user_id, label, recipient, phone, detail, zone_id, is_primary
       FROM addresses
       WHERE user_id = $1
       ORDER BY is_primary DESC, created_at ASC`,
      [req.user.sub]
    );
    res.json(rows.map(toAddressDto));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const label = String(req.body?.label || '').trim();
    const recipient = String(req.body?.recipient || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const detail = String(req.body?.detail || '').trim();
    const zoneId = req.body?.zoneId ? String(req.body.zoneId) : null;
    const isPrimary = Boolean(req.body?.isPrimary);

    if (!label || !recipient || !phone || !detail) {
      return res.status(400).json({
        error: 'Label, penerima, nomor telepon, dan detail alamat wajib diisi.',
      });
    }

    await client.query('BEGIN');
    if (isPrimary) {
      await client.query(
        'UPDATE addresses SET is_primary = FALSE WHERE user_id = $1',
        [req.user.sub]
      );
    }

    const id = `addr-${crypto.randomUUID()}`;
    const { rows } = await client.query(
      `INSERT INTO addresses (id, user_id, label, recipient, phone, detail, zone_id, is_primary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, user_id, label, recipient, phone, detail, zone_id, is_primary`,
      [id, req.user.sub, label, recipient, phone, detail, zoneId, isPrimary]
    );

    await client.query('COMMIT');
    return res.status(201).json(toAddressDto(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

router.patch('/:id', async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      'SELECT * FROM addresses WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.sub]
    );
    if (existingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Alamat tidak ditemukan.' });
    }

    const current = existingRes.rows[0];
    const isPrimary =
      req.body?.isPrimary !== undefined
        ? Boolean(req.body.isPrimary)
        : current.is_primary;

    if (isPrimary) {
      await client.query(
        'UPDATE addresses SET is_primary = FALSE WHERE user_id = $1',
        [req.user.sub]
      );
    }

    const { rows } = await client.query(
      `UPDATE addresses
       SET label = $1, recipient = $2, phone = $3, detail = $4, zone_id = $5, is_primary = $6
       WHERE id = $7 AND user_id = $8
       RETURNING id, user_id, label, recipient, phone, detail, zone_id, is_primary`,
      [
        req.body?.label !== undefined ? String(req.body.label).trim() : current.label,
        req.body?.recipient !== undefined ? String(req.body.recipient).trim() : current.recipient,
        req.body?.phone !== undefined ? String(req.body.phone).trim() : current.phone,
        req.body?.detail !== undefined ? String(req.body.detail).trim() : current.detail,
        req.body?.zoneId !== undefined ? req.body.zoneId : current.zone_id,
        isPrimary,
        req.params.id,
        req.user.sub,
      ]
    );

    await client.query('COMMIT');
    return res.json(toAddressDto(rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await pool.query(
      'DELETE FROM addresses WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.sub]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Alamat tidak ditemukan.' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
