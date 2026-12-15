import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

function toUserDto(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

router.get('/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', service: 'auth-service' });
});

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (!name || !email || password.length < 4) {
      return res.status(400).json({
        error: 'Nama, email, dan kata sandi (minimal 4 karakter) wajib diisi.',
      });
    }

    const existing = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = $1',
      [email]
    );
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'Email sudah digunakan.' });
    }

    const id = `user-${crypto.randomUUID()}`;
    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, 'customer')
       RETURNING id, name, email, phone, role, created_at`,
      [id, name, email, phone, passwordHash]
    );

    const user = toUserDto(rows[0]);
    return res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const identifier = String(
      req.body?.identifier || req.body?.email || ''
    ).trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      return res
        .status(400)
        .json({ error: 'Email/telepon dan kata sandi wajib diisi.' });
    }

    const { rows } = await pool.query(
      `SELECT id, name, email, phone, password_hash, role, created_at
       FROM users
       WHERE LOWER(email) = $1 OR (phone <> '' AND phone = $2)
       LIMIT 1`,
      [identifier.toLowerCase(), identifier]
    );

    if (rows.length === 0) {
      return res
        .status(401)
        .json({ error: 'Email atau nomor telepon belum terdaftar.' });
    }

    const row = rows[0];
    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Kata sandi salah.' });
    }

    const user = toUserDto(row);
    return res.json({ token: signToken(user), user });
  } catch (err) {
    return next(err);
  }
});

router.post('/guest', async (_req, res, next) => {
  try {
    const guestEmail = 'tamu@kedaiummi.local';
    let { rows } = await pool.query(
      `SELECT id, name, email, phone, role, created_at
       FROM users WHERE email = $1 LIMIT 1`,
      [guestEmail]
    );

    if (rows.length === 0) {
      const id = `user-${crypto.randomUUID()}`;
      const randomHash = await bcrypt.hash(crypto.randomUUID(), 10);
      ({ rows } = await pool.query(
        `INSERT INTO users (id, name, email, phone, password_hash, role)
         VALUES ($1, 'Tamu', $2, '', $3, 'customer')
         RETURNING id, name, email, phone, role, created_at`,
        [id, guestEmail, randomHash]
      ));
    }

    const user = toUserDto(rows[0]);
    return res.json({ token: signToken(user), user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, phone, role, created_at
       FROM users WHERE id = $1`,
      [req.user.sub]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }
    return res.json(toUserDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.phone || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Nama wajib diisi.' });
    }

    const { rows } = await pool.query(
      `UPDATE users
       SET name = $1, phone = $2
       WHERE id = $3
       RETURNING id, name, email, phone, role, created_at`,
      [name, phone, req.user.sub]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    }
    return res.json(toUserDto(rows[0]));
  } catch (err) {
    return next(err);
  }
});

export default router;
