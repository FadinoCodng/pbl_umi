import { pool } from './db.js';

const SEED_CATEGORIES = [
  { id: 'cat-kebab', name: 'Kebab', emoji: '🌯', sortOrder: 0 },
  { id: 'cat-mozarella', name: 'Mozarella', emoji: '🧀', sortOrder: 1 },
  { id: 'cat-hottang', name: 'Hottang', emoji: '🌭', sortOrder: 2 },
  { id: 'cat-sandwich', name: 'Sandwich', emoji: '🥪', sortOrder: 3 },
  { id: 'cat-burger', name: 'Burger', emoji: '🍔', sortOrder: 4 },
  { id: 'cat-bakso', name: 'Bakso', emoji: '🍲', sortOrder: 5 },
  { id: 'cat-mie', name: 'Mie Ayam', emoji: '🍜', sortOrder: 6 },
  { id: 'cat-miso', name: 'Miso', emoji: '🍥', sortOrder: 7 },
  { id: 'cat-lotek', name: 'Lotek', emoji: '🥗', sortOrder: 8 },
  { id: 'cat-nasgor', name: 'Nasi Goreng', emoji: '🍚', sortOrder: 9 },
  { id: 'cat-es-jeruk', name: 'Es Jeruk', emoji: '🍊', sortOrder: 10 },
  { id: 'cat-jeruk-hangat', name: 'Jeruk Hangat', emoji: '🍵', sortOrder: 11 },
  { id: 'cat-juice-kurma', name: 'Juice Kurma', emoji: '🥤', sortOrder: 12 },
];

const SEED_PRODUCTS = [
  {
    id: 'prod-kebab',
    categoryId: 'cat-kebab',
    image: 'assets/images/products/kebab.jpg',
    name: 'Kebab',
    description: 'Kebab hangat dengan isian pilihan, sayuran segar, dan saus khas Kedai Ummi.',
    price: 7000,
    emoji: '🌯',
    sortOrder: 0,
    variants: [
      { id: 'kebab-daging', name: 'Daging', priceDelta: 0 },
      { id: 'kebab-telur', name: 'Telur', priceDelta: 0 },
      { id: 'kebab-keju', name: 'Keju', priceDelta: 0 },
      { id: 'kebab-daging-keju', name: 'Daging Keju', priceDelta: 2000 },
      { id: 'kebab-daging-telur', name: 'Daging Telur', priceDelta: 2000 },
      { id: 'kebab-spesial', name: 'Spesial', priceDelta: 4000 },
    ],
  },
  {
    id: 'prod-mozarella',
    categoryId: 'cat-mozarella',
    image: 'assets/images/products/mozarella.jpg',
    name: 'Mozarella',
    description: 'Mozarella gurih dengan aneka rasa manis, cocok untuk camilan sore.',
    price: 7000,
    emoji: '🧀',
    sortOrder: 1,
    variants: [
      { id: 'mozarella-original', name: 'Original', priceDelta: 0 },
      { id: 'mozarella-coklat', name: 'Coklat', priceDelta: 0 },
      { id: 'mozarella-tiramisu', name: 'Tiramisu', priceDelta: 0 },
      { id: 'mozarella-greentea', name: 'Greentea', priceDelta: 0 },
    ],
  },
  {
    id: 'prod-hottang',
    categoryId: 'cat-hottang',
    image: 'assets/images/products/hottang.jpg',
    name: 'Hottang',
    description: 'Hottang renyah dengan isian sosis atau keju mozarella yang lumer.',
    price: 7000,
    emoji: '🌭',
    sortOrder: 2,
    variants: [
      { id: 'hottang-sosis', name: 'Sosis', priceDelta: 0 },
      { id: 'hottang-keju', name: 'Keju Mozarella', priceDelta: 0 },
    ],
  },
  {
    id: 'prod-sandwich',
    categoryId: 'cat-sandwich',
    image: 'assets/images/products/sandwich.jpg',
    name: 'Sandwich',
    description: 'Sandwich praktis dengan roti lembut dan isian segar.',
    price: 7000,
    emoji: '🥪',
    sortOrder: 3,
    variants: [],
  },
  {
    id: 'prod-burger',
    categoryId: 'cat-burger',
    image: 'assets/images/products/burger.jpg',
    name: 'Burger',
    description: 'Burger dengan daging olahan, keju, dan saus spesial kedai.',
    price: 7000,
    emoji: '🍔',
    sortOrder: 4,
    variants: [
      { id: 'burger-daging', name: 'Daging', priceDelta: 0 },
      { id: 'burger-daging-telur', name: 'Daging Telur', priceDelta: 2000 },
      { id: 'burger-daging-keju', name: 'Daging Keju', priceDelta: 2000 },
      { id: 'burger-spesial', name: 'Daging Spesial', priceDelta: 4000 },
    ],
  },
  {
    id: 'prod-bakso',
    categoryId: 'cat-bakso',
    image: 'assets/images/products/bakso.jpg',
    name: 'Bakso',
    description: 'Bakso sapi dengan kuah kaldu gurih dan pelengkap pilihan.',
    price: 8000,
    emoji: '🍲',
    sortOrder: 5,
    variants: [
      { id: 'bakso-biasa', name: 'Biasa', priceDelta: 0 },
      { id: 'bakso-urat', name: 'Urat', priceDelta: 3000 },
      { id: 'bakso-telur', name: 'Telur', priceDelta: 3000 },
      { id: 'bakso-komplit', name: 'Komplit', priceDelta: 6000 },
    ],
  },
  {
    id: 'prod-mie-ayam',
    categoryId: 'cat-mie',
    image: 'assets/images/products/mie-ayam.jpg',
    name: 'Mie Ayam',
    description: 'Mie ayam kenyal dengan topping ayam berbumbu dan kuah hangat.',
    price: 8000,
    emoji: '🍜',
    sortOrder: 6,
    variants: [
      { id: 'mie-ayam', name: 'Mie Ayam', priceDelta: 0 },
      { id: 'mie-bakso', name: 'Bakso', priceDelta: 2000 },
      { id: 'mie-telur', name: 'Telur', priceDelta: 5000 },
      { id: 'mie-urat', name: 'Urat', priceDelta: 5000 },
      { id: 'mie-komplit', name: 'Komplit', priceDelta: 8000 },
    ],
  },
  {
    id: 'prod-miso',
    categoryId: 'cat-miso',
    image: 'assets/images/products/miso.jpg',
    name: 'Miso',
    description: 'Miso hangat dengan kuah gurih, tersedia aneka topping.',
    price: 7000,
    emoji: '🍥',
    sortOrder: 7,
    variants: [
      { id: 'miso-biasa', name: 'Biasa', priceDelta: 0 },
      { id: 'miso-bakso', name: 'Bakso', priceDelta: 2000 },
      { id: 'miso-telur', name: 'Telur', priceDelta: 5000 },
      { id: 'miso-urat', name: 'Urat', priceDelta: 5000 },
      { id: 'miso-komplit', name: 'Komplit', priceDelta: 8000 },
      { id: 'miso-nasi', name: 'Miso + Nasi', priceDelta: 3000 },
    ],
  },
  {
    id: 'prod-lotek',
    categoryId: 'cat-lotek',
    image: 'assets/images/products/lotek.jpg',
    name: 'Lotek',
    description: 'Sayuran segar dengan bumbu kacang khas Sunda dan kerupuk.',
    price: 10000,
    emoji: '🥗',
    sortOrder: 8,
    variants: [
      { id: 'lotek-lontong', name: 'Lontong', priceDelta: 0 },
      { id: 'lotek-biasa', name: 'Biasa', priceDelta: 0 },
      { id: 'lotek-bakso', name: 'Bakso', priceDelta: 2000 },
      { id: 'lotek-urat', name: 'Urat', priceDelta: 3000 },
      { id: 'lotek-telur', name: 'Telur', priceDelta: 3000 },
    ],
  },
  {
    id: 'prod-nasi-goreng',
    categoryId: 'cat-nasgor',
    image: 'assets/images/products/nasi-goreng.jpg',
    name: 'Nasi Goreng',
    description: 'Nasi goreng kampung dengan bumbu meresap dan topping pilihan.',
    price: 10000,
    emoji: '🍚',
    sortOrder: 9,
    variants: [
      { id: 'nasgor-telur', name: 'Telur', priceDelta: 0 },
      { id: 'nasgor-bakso', name: 'Bakso', priceDelta: 3000 },
      { id: 'nasgor-ayam', name: 'Ayam', priceDelta: 3000 },
      { id: 'nasgor-petai', name: 'Petai', priceDelta: 3000 },
      { id: 'nasgor-minas', name: 'Minas', priceDelta: 2000 },
    ],
  },
  {
    id: 'prod-es-jeruk',
    categoryId: 'cat-es-jeruk',
    image: 'assets/images/products/es-jeruk.jpg',
    name: 'Es Jeruk',
    description: 'Perasan jeruk segar dengan es batu, tersedia aneka campuran.',
    price: 6000,
    emoji: '🍊',
    sortOrder: 10,
    variants: [
      { id: 'esjeruk-original', name: 'Original', priceDelta: 0 },
      { id: 'esjeruk-susu', name: 'Susu', priceDelta: 2000 },
      { id: 'esjeruk-madu', name: 'Madu', priceDelta: 2000 },
      { id: 'esjeruk-yakult', name: 'Yakult', priceDelta: 3000 },
    ],
  },
  {
    id: 'prod-jeruk-hangat',
    categoryId: 'cat-jeruk-hangat',
    image: 'assets/images/products/jeruk-hangat.jpg',
    name: 'Jeruk Hangat',
    description: 'Jeruk hangat yang menenangkan, cocok dinikmati kapan saja.',
    price: 6000,
    emoji: '🍵',
    sortOrder: 11,
    variants: [
      { id: 'jerukhangat-original', name: 'Original', priceDelta: 0 },
      { id: 'jerukhangat-susu', name: 'Susu', priceDelta: 2000 },
      { id: 'jerukhangat-madu', name: 'Madu', priceDelta: 2000 },
      { id: 'jerukhangat-yakult', name: 'Yakult', priceDelta: 3000 },
    ],
  },
  {
    id: 'prod-juice-kurma',
    categoryId: 'cat-juice-kurma',
    image: 'assets/images/products/juice-kurma.jpg',
    name: 'Juice Kurma',
    description: 'Juice kurma lembut dan manis alami, tersedia varian buah.',
    price: 10000,
    emoji: '🥤',
    sortOrder: 12,
    variants: [
      { id: 'kurma-original', name: 'Original', priceDelta: 0 },
      { id: 'kurma-alpukat', name: 'Alpukat', priceDelta: 0 },
      { id: 'kurma-alpukat-kurma', name: 'Kurma Alpukat', priceDelta: 5000 },
      { id: 'kurma-pisang', name: 'Kurma Pisang', priceDelta: 5000 },
    ],
  },
];

const SEED_TABLES = [
  { id: 'table-a1', code: 'A1', label: 'Meja A1' },
  { id: 'table-a2', code: 'A2', label: 'Meja A2' },
  { id: 'table-a3', code: 'A3', label: 'Meja A3' },
  { id: 'table-b1', code: 'B1', label: 'Meja B1' },
  { id: 'table-b2', code: 'B2', label: 'Meja B2' },
  { id: 'table-b3', code: 'B3', label: 'Meja B3' },
];

/**
 * Seed initial catalog data matching warung-ummi/lib/data/seed_data.dart.
 */
export async function seedIfEmpty() {
  const catCount = await pool.query('SELECT COUNT(*)::int AS count FROM categories');
  if (catCount.rows[0].count === 0) {
    for (const c of SEED_CATEGORIES) {
      await pool.query(
        `INSERT INTO categories (id, name, emoji, sort_order, active)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [c.id, c.name, c.emoji, c.sortOrder]
      );
    }

    for (const p of SEED_PRODUCTS) {
      await pool.query(
        `INSERT INTO products (id, category_id, name, description, price, image, emoji, available, variants, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8::jsonb, $9)`,
        [
          p.id,
          p.categoryId,
          p.name,
          p.description,
          p.price,
          p.image,
          p.emoji,
          JSON.stringify(p.variants),
          p.sortOrder,
        ]
      );
    }
  }

  const tableCount = await pool.query('SELECT COUNT(*)::int AS count FROM table_spots');
  if (tableCount.rows[0].count === 0) {
    for (const t of SEED_TABLES) {
      await pool.query(
        `INSERT INTO table_spots (id, code, label, active)
         VALUES ($1, $2, $3, TRUE)`,
        [t.id, t.code, t.label]
      );
    }
  }

  const settingsCount = await pool.query('SELECT COUNT(*)::int AS count FROM store_settings');
  if (settingsCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO store_settings (
         id, name, tagline, description, address, phone, is_open, open_hours,
         bank_name, bank_number, bank_holder, qris_note, delivery_enabled
       ) VALUES (
         1,
         'Kedai Ummi',
         'Masakan rumahan, rasa istimewa',
         'Kedai Ummi menyajikan aneka makanan dan minuman rumahan dengan bahan segar setiap hari.',
         'Jl. Sukajadi No. 88, Bandung',
         '0812-3456-7890',
         TRUE,
         '09.00 - 21.00',
         'BCA',
         '1234567890',
         'Kedai Ummi',
         'QRIS resmi Kedai Ummi tersedia di kasir. Silakan scan dan unggah bukti pembayaran.',
         TRUE
       )`
    );
  }
}
