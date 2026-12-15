import crypto from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function toProductDto(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    price: row.price,
    image: row.image,
    emoji: row.emoji,
    available: row.available,
    variants: Array.isArray(row.variants) ? row.variants : [],
    sortOrder: row.sort_order,
  };
}

function normalizeVariants(rawVariants) {
  if (!Array.isArray(rawVariants)) return [];
  return rawVariants
    .filter((v) => v && String(v.name || '').trim())
    .map((v) => ({
      id: String(v.id || `var-${crypto.randomUUID()}`),
      name: String(v.name).trim(),
      priceDelta: Number(v.priceDelta ?? 0),
    }));
}

router.get('/', async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.query.categoryId) {
      params.push(String(req.query.categoryId));
      conditions.push(`category_id = $${params.length}`);
    }
    if (req.query.available === 'true') {
      conditions.push('available = TRUE');
    }
    if (req.query.q) {
      params.push(`%${String(req.query.q).trim().toLowerCase()}%`);
      conditions.push(
        `(LOWER(name) LIKE $${params.length} OR LOWER(description) LIKE $${params.length})`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT id, category_id, name, description, price, image, emoji, available, variants, sort_order
       FROM products
       ${where}
       ORDER BY sort_order ASC, name ASC`,
      params
    );
    res.json(rows.map(toProductDto));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, category_id, name, description, price, image, emoji, available, variants, sort_order
       FROM products WHERE id = $1`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    }
    return res.json(toProductDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const categoryId = String(req.body?.categoryId || '').trim();
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const price = Number(req.body?.price ?? 0);
    const image = String(req.body?.image || '').trim();
    const emoji = String(req.body?.emoji || '🍽️').trim() || '🍽️';
    const available = req.body?.available !== undefined ? Boolean(req.body.available) : true;
    const variants = normalizeVariants(req.body?.variants);
    const sortOrder = Number(req.body?.sortOrder ?? 0);

    if (!categoryId || !name || price < 0) {
      return res.status(400).json({
        error: 'Kategori, nama produk, dan harga valid wajib diisi.',
      });
    }

    const id = `prod-${crypto.randomUUID()}`;
    const { rows } = await pool.query(
      `INSERT INTO products (id, category_id, name, description, price, image, emoji, available, variants, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
       RETURNING id, category_id, name, description, price, image, emoji, available, variants, sort_order`,
      [
        id,
        categoryId,
        name,
        description,
        price,
        image,
        emoji,
        available,
        JSON.stringify(variants),
        sortOrder,
      ]
    );
    return res.status(201).json(toProductDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAdmin, async (req, res, next) => {
  try {
    const existing = await pool.query('SELECT * FROM products WHERE id = $1', [
      req.params.id,
    ]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    }
    const current = existing.rows[0];
    const variants =
      req.body?.variants !== undefined
        ? normalizeVariants(req.body.variants)
        : current.variants;

    const { rows } = await pool.query(
      `UPDATE products
       SET category_id = $1, name = $2, description = $3, price = $4,
           image = $5, emoji = $6, available = $7, variants = $8::jsonb, sort_order = $9
       WHERE id = $10
       RETURNING id, category_id, name, description, price, image, emoji, available, variants, sort_order`,
      [
        req.body?.categoryId !== undefined ? String(req.body.categoryId).trim() : current.category_id,
        req.body?.name !== undefined ? String(req.body.name).trim() : current.name,
        req.body?.description !== undefined ? String(req.body.description).trim() : current.description,
        req.body?.price !== undefined ? Number(req.body.price) : current.price,
        req.body?.image !== undefined ? String(req.body.image).trim() : current.image,
        req.body?.emoji !== undefined ? String(req.body.emoji).trim() : current.emoji,
        req.body?.available !== undefined ? Boolean(req.body.available) : current.available,
        JSON.stringify(variants),
        req.body?.sortOrder !== undefined ? Number(req.body.sortOrder) : current.sort_order,
        req.params.id,
      ]
    );
    return res.json(toProductDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM products WHERE id = $1', [
      req.params.id,
    ]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
