import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function toTableDto(row) {
  return {
    id: row.id,
    code: row.code,
    label: row.label,
    active: row.active,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const onlyActive = req.query.active === 'true';
    const { rows } = await pool.query(
      `SELECT id, code, label, active
       FROM table_spots
       ${onlyActive ? 'WHERE active = TRUE' : ''}
       ORDER BY code ASC`
    );
    res.json(rows.map(toTableDto));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const label = String(req.body?.label || '').trim() || `Meja ${code}`;
    const active = req.body?.active !== undefined ? Boolean(req.body.active) : true;

    if (!code) {
      return res.status(400).json({ error: 'Kode meja wajib diisi.' });
    }

    const id = `table-${crypto.randomUUID()}`;
    const { rows } = await pool.query(
      `INSERT INTO table_spots (id, code, label, active)
       VALUES ($1, $2, $3, $4)
       RETURNING id, code, label, active`,
      [id, code, label, active]
    );
    return res.status(201).json(toTableDto(rows[0]));
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Kode meja sudah terdaftar.' });
    }
    return next(err);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM table_spots WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Meja tidak ditemukan.' });
    }
    const current = existing.rows[0];
    const { rows } = await pool.query(
      `UPDATE table_spots
       SET code = $1, label = $2, active = $3
       WHERE id = $4
       RETURNING id, code, label, active`,
      [
        req.body?.code !== undefined ? String(req.body.code).trim().toUpperCase() : current.code,
        req.body?.label !== undefined ? String(req.body.label).trim() : current.label,
        req.body?.active !== undefined ? Boolean(req.body.active) : current.active,
        req.params.id,
      ]
    );
    return res.json(toTableDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM table_spots WHERE id = $1', [
      req.params.id,
    ]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Meja tidak ditemukan.' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
