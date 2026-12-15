import { pool } from './db.js';

function formatOrderNumber(date, counter) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `KU-${year}${month}${day}-${String(counter).padStart(4, '0')}`;
}

/**
 * Seed initial zones, couriers, and sample orders matching
 * warung-ummi/lib/data/seed_data.dart when empty.
 */
export async function seedIfEmpty() {
  const zoneCount = await pool.query('SELECT COUNT(*)::int AS count FROM delivery_zones');
  if (zoneCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO delivery_zones (id, name, fee, active)
       VALUES
         ('zone-sekitar', 'Sekitar Kedai (0-2 km)', 5000, TRUE),
         ('zone-dalam', 'Dalam Kota (2-7 km)', 8000, TRUE),
         ('zone-luar', 'Luar Kota (7-15 km)', 12000, TRUE)`
    );
  }

  const courierCount = await pool.query('SELECT COUNT(*)::int AS count FROM couriers');
  if (courierCount.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO couriers (id, name, phone, active, available)
       VALUES
         ('courier-andi', 'Andi', '0813-1111-2222', TRUE, TRUE),
         ('courier-rizky', 'Rizky', '0813-3333-4444', TRUE, TRUE),
         ('courier-dedi', 'Dedi', '0813-5555-6666', TRUE, FALSE)`
    );
  }

  const orderCount = await pool.query('SELECT COUNT(*)::int AS count FROM orders');
  if (orderCount.rows[0].count === 0) {
    const now = Date.now();
    const hoursAgo = (h) => new Date(now - h * 3600 * 1000);
    const minsAgo = (m) => new Date(now - m * 60 * 1000);

    const created1 = hoursAgo(51);
    const created2 = hoursAgo(3);
    const created3 = minsAgo(75);
    const created4 = hoursAgo(28);

    const seedOrders = [
      {
        id: 'order-1',
        orderNumber: formatOrderNumber(created1, 1),
        userId: 'user-budi',
        customerName: 'Budi Santoso',
        customerPhone: '0812-9876-5432',
        serviceType: 'delivery',
        addressText: 'Jl. Melati No. 12, RT 03/RW 05, Sukajadi, Bandung',
        zoneName: 'Sekitar Kedai (0-2 km)',
        items: [
          {
            productId: 'prod-kebab',
            name: 'Kebab',
            image: 'assets/images/products/kebab.jpg',
            emoji: '🌯',
            variantName: 'Daging Keju',
            unitPrice: 9000,
            qty: 2,
            note: '',
          },
          {
            productId: 'prod-es-jeruk',
            name: 'Es Jeruk',
            image: 'assets/images/products/es-jeruk.jpg',
            emoji: '🍊',
            variantName: 'Original',
            unitPrice: 6000,
            qty: 1,
            note: '',
          },
        ],
        subtotal: 24000,
        deliveryFee: 5000,
        total: 29000,
        status: 'completed',
        paymentMethod: 'qris',
        paymentStatus: 'paid',
        courierId: 'courier-andi',
        courierName: 'Andi',
        note: '',
        createdAt: created1,
        updatedAt: new Date(created1.getTime() + 2 * 3600 * 1000),
        timeline: [
          { status: 'pendingConfirmation', at: created1.toISOString(), note: '' },
          { status: 'completed', at: new Date(created1.getTime() + 2 * 3600 * 1000).toISOString(), note: 'Diantar oleh Andi' },
        ],
      },
      {
        id: 'order-2',
        orderNumber: formatOrderNumber(created2, 2),
        userId: 'user-budi',
        customerName: 'Budi Santoso',
        customerPhone: '0812-9876-5432',
        serviceType: 'takeaway',
        items: [
          {
            productId: 'prod-nasi-goreng',
            name: 'Nasi Goreng',
            image: 'assets/images/products/nasi-goreng.jpg',
            emoji: '🍚',
            variantName: 'Ayam',
            unitPrice: 13000,
            qty: 1,
            note: '',
          },
          {
            productId: 'prod-es-jeruk',
            name: 'Es Jeruk',
            image: 'assets/images/products/es-jeruk.jpg',
            emoji: '🍊',
            variantName: 'Susu',
            unitPrice: 8000,
            qty: 1,
            note: '',
          },
        ],
        subtotal: 21000,
        deliveryFee: 0,
        total: 21000,
        status: 'pendingConfirmation',
        paymentMethod: 'transfer',
        paymentStatus: 'pending',
        note: 'Sambal dipisah ya, terima kasih.',
        createdAt: created2,
        updatedAt: created2,
        timeline: [
          { status: 'pendingConfirmation', at: created2.toISOString(), note: '' },
        ],
      },
      {
        id: 'order-3',
        orderNumber: formatOrderNumber(created3, 3),
        userId: 'user-budi',
        customerName: 'Budi Santoso',
        customerPhone: '0812-9876-5432',
        serviceType: 'dineIn',
        tableCode: 'A2',
        items: [
          {
            productId: 'prod-bakso',
            name: 'Bakso',
            image: 'assets/images/products/bakso.jpg',
            emoji: '🍲',
            variantName: 'Komplit',
            unitPrice: 14000,
            qty: 1,
            note: '',
          },
          {
            productId: 'prod-mie-ayam',
            name: 'Mie Ayam',
            image: 'assets/images/products/mie-ayam.jpg',
            emoji: '🍜',
            variantName: 'Mie Ayam',
            unitPrice: 8000,
            qty: 1,
            note: '',
          },
        ],
        subtotal: 22000,
        deliveryFee: 0,
        total: 22000,
        status: 'preparing',
        paymentMethod: 'cash',
        paymentStatus: 'unpaid',
        note: '',
        createdAt: created3,
        updatedAt: new Date(created3.getTime() + 8 * 60 * 1000),
        timeline: [
          { status: 'pendingConfirmation', at: created3.toISOString(), note: '' },
          { status: 'confirmed', at: new Date(created3.getTime() + 3 * 60 * 1000).toISOString(), note: '' },
          { status: 'preparing', at: new Date(created3.getTime() + 8 * 60 * 1000).toISOString(), note: '' },
        ],
      },
      {
        id: 'order-4',
        orderNumber: formatOrderNumber(created4, 4),
        userId: 'user-siti',
        customerName: 'Siti Rahayu',
        customerPhone: '0813-2211-8899',
        serviceType: 'takeaway',
        items: [
          {
            productId: 'prod-burger',
            name: 'Burger',
            image: 'assets/images/products/burger.jpg',
            emoji: '🍔',
            variantName: 'Daging Spesial',
            unitPrice: 11000,
            qty: 1,
            note: '',
          },
          {
            productId: 'prod-es-jeruk',
            name: 'Es Jeruk',
            image: 'assets/images/products/es-jeruk.jpg',
            emoji: '🍊',
            variantName: 'Madu',
            unitPrice: 8000,
            qty: 1,
            note: '',
          },
        ],
        subtotal: 19000,
        deliveryFee: 0,
        total: 19000,
        status: 'completed',
        paymentMethod: 'cash',
        paymentStatus: 'paid',
        note: '',
        createdAt: created4,
        updatedAt: new Date(created4.getTime() + 25 * 60 * 1000),
        timeline: [
          { status: 'pendingConfirmation', at: created4.toISOString(), note: '' },
          { status: 'completed', at: new Date(created4.getTime() + 25 * 60 * 1000).toISOString(), note: '' },
        ],
      },
    ];

    for (const o of seedOrders) {
      await pool.query(
        `INSERT INTO orders (
           id, order_number, user_id, customer_name, customer_phone,
           service_type, table_code, address_text, zone_name, items,
           subtotal, delivery_fee, total, status, payment_method, payment_status,
           courier_id, courier_name, note, timeline, created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb,
           $11, $12, $13, $14, $15, $16, $17, $18, $19, $20::jsonb, $21, $22
         )`,
        [
          o.id,
          o.orderNumber,
          o.userId,
          o.customerName,
          o.customerPhone,
          o.serviceType,
          o.tableCode || null,
          o.addressText || null,
          o.zoneName || null,
          JSON.stringify(o.items),
          o.subtotal,
          o.deliveryFee,
          o.total,
          o.status,
          o.paymentMethod,
          o.paymentStatus,
          o.courierId || null,
          o.courierName || null,
          o.note || '',
          JSON.stringify(o.timeline),
          o.createdAt,
          o.updatedAt,
        ]
      );
    }

    await pool.query("SELECT setval('order_number_seq', $1)", [seedOrders.length]);
  }
}
