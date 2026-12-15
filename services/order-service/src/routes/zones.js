import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function toZoneDto(row) {
  return {
    id: row.id,
    name: row.name,
    fee: row.fee,
    active: row.active,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const onlyActive = req.query.active === 'true';
    const { rows } = await pool.query(
      `SELECT id, name, fee, active
       FROM delivery_zones
       ${onlyActive ? 'WHERE active = TRUE' : ''}
       ORDER BY fee ASC, name ASC`
    );
    res.json(rows.map(toZoneDto));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const fee = Number(req.body?.fee ?? 0);
    const active = req.body?.active !== undefined ? Boolean(req.body.active) : true;
    if (!name || fee < 0) {
      return res.status(400).json({ error: 'Nama zona dan tarif valid wajib diisi.' });
    }

    const id = `zone-${crypto.randomUUID()}`;
    const { rows } = await pool.query(
      `INSERT INTO delivery_zones (id, name, fee, active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, fee, active`,
      [id, name, fee, active]
    );
    return res.status(201).json(toZoneDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM delivery_zones WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Zona pengiriman tidak ditemukan.' });
    }
    const c = existing.rows[0];
    const { rows } = await pool.query(
      `UPDATE delivery_zones
       SET name = $1, fee = $2, active = $3
       WHERE id = $4
       RETURNING id, name, fee, active`,
      [
        req.body?.name !== undefined ? String(req.body.name).trim() : c.name,
        req.body?.fee !== undefined ? Number(req.body.fee) : c.fee,
        req.body?.active !== undefined ? Boolean(req.body.active) : c.active,
        req.params.id,
      ]
    );
    return res.json(toZoneDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM delivery_zones WHERE id = $1', [
      req.params.id,
    ]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Zona pengiriman tidak ditemukan.' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
