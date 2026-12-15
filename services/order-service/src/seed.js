import { pool } from './db.js';

function formatOrderNumber(date, counter) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `KU-${year}${month}${day}-${String(counter).padStart(4, '0')}`;
}

/**
 * Seed initial zones, couriers, and sample normalized orders matching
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
        zoneId: 'zone-sekitar',
        zoneName: 'Sekitar Kedai (0-2 km)',
        items: [
          {
            id: 'oi-seed-1-1',
            productId: 'prod-kebab',
            name: 'Kebab',
            image: 'assets/images/products/kebab.jpg',
            emoji: '🌯',
            variantId: 'kebab-daging-keju',
            variantName: 'Daging Keju',
            unitPrice: 9000,
            qty: 2,
            note: '',
            customization: '',
          },
          {
            id: 'oi-seed-1-2',
            productId: 'prod-es-jeruk',
            name: 'Es Jeruk',
            image: 'assets/images/products/es-jeruk.jpg',
            emoji: '🍊',
            variantId: 'esjeruk-original',
            variantName: 'Original',
            unitPrice: 6000,
            qty: 1,
            note: '',
            customization: '',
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
        courierPhone: '0813-1111-2222',
        note: '',
        createdAt: created1,
        updatedAt: new Date(created1.getTime() + 2 * 3600 * 1000),
        timeline: [
          { status: 'pendingConfirmation', at: created1.toISOString(), note: '' },
          {
            status: 'completed',
            at: new Date(created1.getTime() + 2 * 3600 * 1000).toISOString(),
            note: 'Diantar oleh Andi',
          },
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
            id: 'oi-seed-2-1',
            productId: 'prod-nasi-goreng',
            name: 'Nasi Goreng',
            image: 'assets/images/products/nasi-goreng.jpg',
            emoji: '🍚',
            variantId: 'nasgor-ayam',
            variantName: 'Ayam',
            unitPrice: 13000,
            qty: 1,
            note: '',
            customization: '',
          },
          {
            id: 'oi-seed-2-2',
            productId: 'prod-es-jeruk',
            name: 'Es Jeruk',
            image: 'assets/images/products/es-jeruk.jpg',
            emoji: '🍊',
            variantId: 'esjeruk-susu',
            variantName: 'Susu',
            unitPrice: 8000,
            qty: 1,
            note: '',
            customization: '',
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
            id: 'oi-seed-3-1',
            productId: 'prod-bakso',
            name: 'Bakso',
            image: 'assets/images/products/bakso.jpg',
            emoji: '🍲',
            variantId: 'bakso-komplit',
            variantName: 'Komplit',
            unitPrice: 14000,
            qty: 1,
            note: '',
            customization: '',
          },
          {
            id: 'oi-seed-3-2',
            productId: 'prod-mie-ayam',
            name: 'Mie Ayam',
            image: 'assets/images/products/mie-ayam.jpg',
            emoji: '🍜',
            variantId: 'mie-ayam',
            variantName: 'Mie Ayam',
            unitPrice: 8000,
            qty: 1,
            note: '',
            customization: '',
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
          {
            status: 'confirmed',
            at: new Date(created3.getTime() + 3 * 60 * 1000).toISOString(),
            note: '',
          },
          {
            status: 'preparing',
            at: new Date(created3.getTime() + 8 * 60 * 1000).toISOString(),
            note: '',
          },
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
            id: 'oi-seed-4-1',
            productId: 'prod-burger',
            name: 'Burger',
            image: 'assets/images/products/burger.jpg',
            emoji: '🍔',
            variantId: 'burger-spesial',
            variantName: 'Daging Spesial',
            unitPrice: 11000,
            qty: 1,
            note: '',
            customization: '',
          },
          {
            id: 'oi-seed-4-2',
            productId: 'prod-es-jeruk',
            name: 'Es Jeruk',
            image: 'assets/images/products/es-jeruk.jpg',
            emoji: '🍊',
            variantId: 'esjeruk-madu',
            variantName: 'Madu',
            unitPrice: 8000,
            qty: 1,
            note: '',
            customization: '',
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
          {
            status: 'completed',
            at: new Date(created4.getTime() + 25 * 60 * 1000).toISOString(),
            note: '',
          },
        ],
      },
    ];

    for (const o of seedOrders) {
      await pool.query(
        `INSERT INTO orders (
           id, order_number, user_id, customer_name, customer_phone,
           service_type, table_code, address_text, zone_id, zone_name,
           subtotal, delivery_fee, total, status, payment_method,
           note, timeline, created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9, $10,
           $11, $12, $13, $14, $15,
           $16, $17::jsonb, $18, $19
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
          o.zoneId || null,
          o.zoneName || null,
          o.subtotal,
          o.deliveryFee,
          o.total,
          o.status,
          o.paymentMethod,
          o.note || '',
          JSON.stringify(o.timeline),
          o.createdAt,
          o.updatedAt,
        ]
      );

      for (const item of o.items) {
        await pool.query(
          `INSERT INTO order_items (
             id, order_id, product_id, name, image, emoji,
             variant_id, variant_name, unit_price, qty, line_total,
             note, customization_summary, service_type, created_at
           ) VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9, $10, $11,
             $12, $13, $14, $15
           )`,
          [
            item.id,
            o.id,
            item.productId,
            item.name,
            item.image,
            item.emoji,
            item.variantId || null,
            item.variantName || null,
            item.unitPrice,
            item.qty,
            item.unitPrice * item.qty,
            item.note || '',
            item.customization || '',
            o.serviceType,
            o.createdAt,
          ]
        );
      }

      await pool.query(
        `INSERT INTO payments (
           id, order_id, method, status, amount,
           bank_name, bank_number, bank_holder, qris_note,
           verified_at, created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9,
           $10, $11, $12
         )`,
        [
          `pay-seed-${o.id}`,
          o.id,
          o.paymentMethod,
          o.paymentStatus,
          o.total,
          o.paymentMethod === 'transfer' ? 'BCA' : null,
          o.paymentMethod === 'transfer' ? '1234567890' : null,
          o.paymentMethod === 'transfer' ? 'Kedai Ummi' : null,
          o.paymentMethod === 'qris'
            ? 'QRIS resmi Kedai Ummi tersedia di kasir. Silakan scan dan unggah bukti pembayaran.'
            : null,
          o.paymentStatus === 'paid' ? o.updatedAt : null,
          o.createdAt,
          o.updatedAt,
        ]
      );

      if (o.serviceType === 'delivery') {
        await pool.query(
          `INSERT INTO delivery_assignments (
             id, order_id, courier_id, courier_name, courier_phone,
             zone_id, zone_name, delivery_fee, address_text, status,
             assigned_at, delivered_at, created_at, updated_at
           ) VALUES (
             $1, $2, $3, $4, $5,
             $6, $7, $8, $9, $10,
             $11, $12, $13, $14
           )`,
          [
            `del-seed-${o.id}`,
            o.id,
            o.courierId || null,
            o.courierName || null,
            o.courierPhone || null,
            o.zoneId || null,
            o.zoneName || null,
            o.deliveryFee,
            o.addressText || '',
            o.status === 'completed' ? 'delivered' : 'assigned',
            o.courierId ? o.createdAt : null,
            o.status === 'completed' ? o.updatedAt : null,
            o.createdAt,
            o.updatedAt,
          ]
        );
      }
    }

    await pool.query("SELECT setval('order_number_seq', $1)", [seedOrders.length]);
  }
}
