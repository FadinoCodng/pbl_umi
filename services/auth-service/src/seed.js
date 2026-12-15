import bcrypt from 'bcryptjs';
import { pool } from './db.js';

/**
 * Seed initial users and addresses matching warung-ummi/lib/data/seed_data.dart
 * when the database is empty.
 */
export async function seedIfEmpty() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (rows[0].count > 0) return;

  const adminHash = await bcrypt.hash('admin123', 10);
  const customerHash = await bcrypt.hash('123456', 10);

  await pool.query(
    `INSERT INTO users (id, name, email, phone, password_hash, role, created_at)
     VALUES
       ('user-admin', 'Ummi', 'admin@kedaiummi.id', '0812-3456-7890', $1, 'admin', NOW() - INTERVAL '240 days'),
       ('user-budi', 'Budi Santoso', 'budi@mail.com', '0812-9876-5432', $2, 'customer', NOW() - INTERVAL '90 days'),
       ('user-siti', 'Siti Rahayu', 'siti@mail.com', '0813-2211-8899', $2, 'customer', NOW() - INTERVAL '64 days'),
       ('user-andi', 'Andi Pratama', 'andi@mail.com', '0857-3322-1100', $2, 'customer', NOW() - INTERVAL '41 days')`,
    [adminHash, customerHash]
  );

  await pool.query(
    `INSERT INTO addresses (id, user_id, label, recipient, phone, detail, zone_id, is_primary)
     VALUES
       ('addr-budi-1', 'user-budi', 'Rumah', 'Budi Santoso', '0812-9876-5432', 'Jl. Melati No. 12, RT 03/RW 05, Sukajadi, Bandung', 'zone-sekitar', TRUE),
       ('addr-siti-1', 'user-siti', 'Kantor', 'Siti Rahayu', '0813-2211-8899', 'Jl. Setiabudi No. 210, Lantai 2, Bandung', 'zone-dalam', TRUE),
       ('addr-andi-1', 'user-andi', 'Rumah', 'Andi Pratama', '0857-3322-1100', 'Jl. Cihampelas No. 45, Bandung', 'zone-sekitar', TRUE)`
  );
}
