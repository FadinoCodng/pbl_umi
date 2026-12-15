import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function toCategoryDto(row) {
  return {
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    sortOrder: row.sort_order,
    active: row.active,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const onlyActive = req.query.active === 'true';
    const { rows } = await pool.query(
      `SELECT id, name, emoji, sort_order, active
       FROM categories
       ${onlyActive ? 'WHERE active = TRUE' : ''}
       ORDER BY sort_order ASC, name ASC`
    );
    res.json(rows.map(toCategoryDto));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const emoji = String(req.body?.emoji || '🍽️').trim() || '🍽️';
    const sortOrder = Number(req.body?.sortOrder ?? 0);
    const active = req.body?.active !== undefined ? Boolean(req.body.active) : true;

    if (!name) {
      return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
    }

    const id = `cat-${crypto.randomUUID()}`;
    const { rows } = await pool.query(
      `INSERT INTO categories (id, name, emoji, sort_order, active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, emoji, sort_order, active`,
      [id, name, emoji, sortOrder, active]
    );
    return res.status(201).json(toCategoryDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM categories WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
    }
    const current = existing.rows[0];
    const { rows } = await pool.query(
      `UPDATE categories
       SET name = $1, emoji = $2, sort_order = $3, active = $4
       WHERE id = $5
       RETURNING id, name, emoji, sort_order, active`,
      [
        req.body?.name !== undefined ? String(req.body.name).trim() : current.name,
        req.body?.emoji !== undefined ? String(req.body.emoji).trim() : current.emoji,
        req.body?.sortOrder !== undefined ? Number(req.body.sortOrder) : current.sort_order,
        req.body?.active !== undefined ? Boolean(req.body.active) : current.active,
        req.params.id,
      ]
    );
    return res.json(toCategoryDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const productCheck = await pool.query(
      'SELECT COUNT(*)::int AS count FROM products WHERE category_id = $1',
      [req.params.id]
    );
    if (productCheck.rows[0].count > 0) {
      return res.status(409).json({
        error: 'Kategori masih memiliki produk. Pindahkan atau hapus produk terlebih dahulu.',
      });
    }

    const result = await pool.query('DELETE FROM categories WHERE id = $1', [
      req.params.id,
    ]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
