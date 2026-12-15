import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function toCourierDto(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    active: row.active,
    available: row.available,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const onlyActive = req.query.active === 'true';
    const { rows } = await pool.query(
      `SELECT id, name, phone, active, available
       FROM couriers
       ${onlyActive ? 'WHERE active = TRUE' : ''}
       ORDER BY name ASC`
    );
    res.json(rows.map(toCourierDto));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const active = req.body?.active !== undefined ? Boolean(req.body.active) : true;
    const available =
      req.body?.available !== undefined ? Boolean(req.body.available) : true;

    if (!name || !phone) {
      return res.status(400).json({ error: 'Nama dan nomor telepon kurir wajib diisi.' });
    }

    const id = `courier-${crypto.randomUUID()}`;
    const { rows } = await pool.query(
      `INSERT INTO couriers (id, name, phone, active, available)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, phone, active, available`,
      [id, name, phone, active, available]
    );
    return res.status(201).json(toCourierDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM couriers WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Kurir tidak ditemukan.' });
    }
    const c = existing.rows[0];
    const { rows } = await pool.query(
      `UPDATE couriers
       SET name = $1, phone = $2, active = $3, available = $4
       WHERE id = $5
       RETURNING id, name, phone, active, available`,
      [
        req.body?.name !== undefined ? String(req.body.name).trim() : c.name,
        req.body?.phone !== undefined ? String(req.body.phone).trim() : c.phone,
        req.body?.active !== undefined ? Boolean(req.body.active) : c.active,
        req.body?.available !== undefined ? Boolean(req.body.available) : c.available,
        req.params.id,
      ]
    );
    return res.json(toCourierDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM couriers WHERE id = $1', [
      req.params.id,
    ]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Kurir tidak ditemukan.' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
