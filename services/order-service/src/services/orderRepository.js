import { pool } from '../db.js';

export function toOrderDto(row, items = [], payment = null, delivery = null) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    serviceType: row.service_type,
    tableCode: row.table_code,
    addressText: row.address_text,
    zoneId: row.zone_id || delivery?.zoneId || null,
    zoneName: row.zone_name || delivery?.zoneName || null,
    items,
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    total: row.total,
    status: row.status,
    paymentMethod: payment?.method || row.payment_method,
    paymentStatus: payment?.status || (row.payment_method === 'cash' ? 'unpaid' : 'pending'),
    paymentProofPath: payment?.proofPath || null,
    courierId: delivery?.courierId || null,
    courierName: delivery?.courierName || null,
    deliveryStatus: delivery?.status || null,
    note: row.note,
    rejectionReason: row.rejection_reason,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    payment,
    delivery,
  };
}

export async function hydrateOrders(orderRows, dbClient = pool) {
  if (!orderRows || orderRows.length === 0) return [];
  const orderIds = orderRows.map((r) => r.id);

  const [itemsRes, customRes, paymentsRes, deliveriesRes] = await Promise.all([
    dbClient.query(
      `SELECT * FROM order_items
       WHERE order_id = ANY($1::text[])
       ORDER BY created_at ASC, id ASC`,
      [orderIds]
    ),
    dbClient.query(
      `SELECT oic.*
       FROM order_item_customizations oic
       JOIN order_items oi ON oi.id = oic.order_item_id
       WHERE oi.order_id = ANY($1::text[])
       ORDER BY oic.created_at ASC, oic.id ASC`,
      [orderIds]
    ),
    dbClient.query(
      `SELECT * FROM payments WHERE order_id = ANY($1::text[])`,
      [orderIds]
    ),
    dbClient.query(
      `SELECT * FROM delivery_assignments WHERE order_id = ANY($1::text[])`,
      [orderIds]
    ),
  ]);

  const customizationsByItemId = new Map();
  for (const c of customRes.rows) {
    const list = customizationsByItemId.get(c.order_item_id) || [];
    list.push({
      id: c.id,
      ingredientId: c.ingredient_id,
      ingredientName: c.ingredient_name,
      ingredientGroup: c.ingredient_group,
      unitPrice: c.unit_price,
      includedInVariant: c.included_in_variant,
    });
    customizationsByItemId.set(c.order_item_id, list);
  }

  const itemsByOrderId = new Map();
  for (const item of itemsRes.rows) {
    const list = itemsByOrderId.get(item.order_id) || [];
    list.push({
      id: item.id,
      productId: item.product_id,
      name: item.name,
      image: item.image,
      emoji: item.emoji,
      variantId: item.variant_id,
      variantName: item.variant_name,
      unitPrice: item.unit_price,
      qty: item.qty,
      lineTotal: item.line_total,
      note: item.note,
      customization: item.customization_summary,
      serviceType: item.service_type,
      customizations: customizationsByItemId.get(item.id) || [],
    });
    itemsByOrderId.set(item.order_id, list);
  }

  const paymentByOrderId = new Map();
  for (const p of paymentsRes.rows) {
    paymentByOrderId.set(p.order_id, {
      id: p.id,
      orderId: p.order_id,
      method: p.method,
      status: p.status,
      amount: p.amount,
      proofPath: p.proof_path,
      bankName: p.bank_name,
      bankNumber: p.bank_number,
      bankHolder: p.bank_holder,
      qrisNote: p.qris_note,
      verifiedBy: p.verified_by,
      verifiedAt: p.verified_at ? new Date(p.verified_at).toISOString() : null,
      verificationNote: p.verification_note,
      uploadedAt: p.uploaded_at ? new Date(p.uploaded_at).toISOString() : null,
    });
  }

  const deliveryByOrderId = new Map();
  for (const d of deliveriesRes.rows) {
    deliveryByOrderId.set(d.order_id, {
      id: d.id,
      orderId: d.order_id,
      courierId: d.courier_id,
      courierName: d.courier_name,
      courierPhone: d.courier_phone,
      zoneId: d.zone_id,
      zoneName: d.zone_name,
      deliveryFee: d.delivery_fee,
      addressText: d.address_text,
      status: d.status,
      note: d.note,
      assignedAt: d.assigned_at ? new Date(d.assigned_at).toISOString() : null,
      pickedUpAt: d.picked_up_at ? new Date(d.picked_up_at).toISOString() : null,
      deliveredAt: d.delivered_at ? new Date(d.delivered_at).toISOString() : null,
    });
  }

  return orderRows.map((row) =>
    toOrderDto(
      row,
      itemsByOrderId.get(row.id) || [],
      paymentByOrderId.get(row.id) || null,
      deliveryByOrderId.get(row.id) || null
    )
  );
}

export async function findOrderById(orderId, dbClient = pool) {
  const { rows } = await dbClient.query('SELECT * FROM orders WHERE id = $1', [
    orderId,
  ]);
  if (rows.length === 0) return null;
  const [hydrated] = await hydrateOrders(rows, dbClient);
  return hydrated;
}

/**
 * Sync courier availability: a courier is unavailable (available = FALSE)
 * whenever they have at least one active delivery ('pickedUp', 'onTheWay')
 * or an order currently in 'outForDelivery'.
 */
export async function syncCourierAvailability(courierId, dbClient = pool) {
  if (!courierId) return;
  const activeRes = await dbClient.query(
    `SELECT 1
     FROM delivery_assignments da
     JOIN orders o ON o.id = da.order_id
     WHERE da.courier_id = $1
       AND (da.status IN ('pickedUp', 'onTheWay') OR o.status = 'outForDelivery')
     LIMIT 1`,
    [courierId]
  );
  const available = activeRes.rowCount === 0;
  await dbClient.query(
    'UPDATE couriers SET available = $1, updated_at = NOW() WHERE id = $2',
    [available, courierId]
  );
}
