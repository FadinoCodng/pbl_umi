import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { hydrateOrders } from '../services/orderRepository.js';

const router = Router();

router.use(requireAuth);

function buildReportFilters(query) {
  const conditions = [];
  const params = [];

  // Default matches reports_page.dart: paid orders excluding rejected/cancelled.
  if (query.status) {
    params.push(String(query.status));
    conditions.push(`o.status = $${params.length}`);
  } else {
    conditions.push("o.status NOT IN ('rejected', 'cancelled')");
  }

  if (query.paymentStatus) {
    params.push(String(query.paymentStatus));
    conditions.push(`p.status = $${params.length}`);
  } else if (!query.status) {
    conditions.push("p.status = 'paid'");
  }

  if (query.serviceType) {
    params.push(String(query.serviceType));
    conditions.push(`o.service_type = $${params.length}`);
  }
  if (query.from) {
    params.push(new Date(String(query.from)));
    conditions.push(`o.created_at >= $${params.length}`);
  }
  if (query.to) {
    params.push(new Date(String(query.to)));
    conditions.push(`o.created_at <= $${params.length}`);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

/**
 * Sales summary report for Admin (default: paid & non-cancelled/rejected).
 */
router.get('/summary', requireAdmin, async (req, res, next) => {
  try {
    const { where, params } = buildReportFilters(req.query);

    const { rows: orderRows } = await pool.query(
      `SELECT o.id, o.total, o.subtotal, o.delivery_fee, o.service_type,
              o.payment_method, o.created_at
       FROM orders o
       JOIN payments p ON p.order_id = o.id
       ${where}`,
      params
    );

    const orderIds = orderRows.map((r) => r.id);
    let itemRows = [];
    if (orderIds.length > 0) {
      const itemsRes = await pool.query(
        `SELECT product_id, name, emoji, qty, line_total
         FROM order_items
         WHERE order_id = ANY($1::text[])`,
        [orderIds]
      );
      itemRows = itemsRes.rows;
    }

    let totalRevenue = 0;
    let subtotalRevenue = 0;
    let totalDeliveryFee = 0;
    const byServiceType = { dineIn: 0, takeaway: 0, delivery: 0 };
    const byPaymentMethod = { cash: 0, transfer: 0, qris: 0 };
    const dailyMap = new Map();

    for (const row of orderRows) {
      totalRevenue += row.total;
      subtotalRevenue += row.subtotal;
      totalDeliveryFee += row.delivery_fee;
      byServiceType[row.service_type] = (byServiceType[row.service_type] || 0) + 1;
      byPaymentMethod[row.payment_method] =
        (byPaymentMethod[row.payment_method] || 0) + 1;

      const dayKey = new Date(row.created_at).toISOString().slice(0, 10);
      const dayEntry = dailyMap.get(dayKey) || { date: dayKey, orders: 0, revenue: 0 };
      dayEntry.orders += 1;
      dayEntry.revenue += row.total;
      dailyMap.set(dayKey, dayEntry);
    }

    let totalItemsSold = 0;
    const productStats = new Map();
    for (const item of itemRows) {
      totalItemsSold += item.qty;
      const key = item.product_id || item.name;
      const current = productStats.get(key) || {
        productId: item.product_id,
        name: item.name,
        emoji: item.emoji,
        qty: 0,
        revenue: 0,
      };
      current.qty += Number(item.qty || 0);
      current.revenue += Number(item.line_total || 0);
      productStats.set(key, current);
    }

    const topProducts = [...productStats.values()]
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);

    const dailyRevenue = [...dailyMap.values()].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const orderCount = orderRows.length;
    res.json({
      completedOrders: orderCount,
      paidOrders: orderCount,
      totalRevenue,
      subtotalRevenue,
      totalDeliveryFee,
      totalItemsSold,
      averageOrderValue: orderCount === 0 ? 0 : Math.floor(totalRevenue / orderCount),
      byServiceType,
      byPaymentMethod,
      dailyRevenue,
      topProducts,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Detailed transaction list for Admin reports.
 */
router.get('/transactions', requireAdmin, async (req, res, next) => {
  try {
    const { where, params } = buildReportFilters(req.query);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));
    const offset = Math.max(0, Number(req.query.offset || 0));

    const { rows } = await pool.query(
      `SELECT o.id, o.order_number, o.user_id, o.customer_name, o.customer_phone,
              o.service_type, o.table_code, o.zone_name,
              o.subtotal, o.delivery_fee, o.total, o.status,
              o.created_at, o.updated_at,
              p.method AS payment_method, p.status AS payment_status,
              p.verified_at, p.proof_path,
              da.courier_id, da.courier_name, da.status AS delivery_status,
              COALESCE(SUM(oi.qty), 0)::int AS item_count
       FROM orders o
       JOIN payments p ON p.order_id = o.id
       LEFT JOIN delivery_assignments da ON da.order_id = o.id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       ${where}
       GROUP BY o.id, p.id, da.id
       ORDER BY o.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    res.json(
      rows.map((r) => ({
        id: r.id,
        orderNumber: r.order_number,
        userId: r.user_id,
        customerName: r.customer_name,
        customerPhone: r.customer_phone,
        serviceType: r.service_type,
        tableCode: r.table_code,
        zoneName: r.zone_name,
        subtotal: r.subtotal,
        deliveryFee: r.delivery_fee,
        total: r.total,
        itemCount: r.item_count,
        status: r.status,
        paymentMethod: r.payment_method,
        paymentStatus: r.payment_status,
        paymentProofPath: r.proof_path,
        verifiedAt: r.verified_at ? new Date(r.verified_at).toISOString() : null,
        courierId: r.courier_id,
        courierName: r.courier_name,
        deliveryStatus: r.delivery_status,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

/**
 * Order history (Customer sees own orders; Admin sees all orders).
 */
router.get('/history', async (req, res, next) => {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role !== 'admin') {
      params.push(req.user.sub);
      conditions.push(`o.user_id = $${params.length}`);
    }
    if (req.query.status) {
      params.push(String(req.query.status));
      conditions.push(`o.status = $${params.length}`);
    }
    if (req.query.serviceType) {
      params.push(String(req.query.serviceType));
      conditions.push(`o.service_type = $${params.length}`);
    }
    if (req.query.from) {
      params.push(new Date(String(req.query.from)));
      conditions.push(`o.created_at >= $${params.length}`);
    }
    if (req.query.to) {
      params.push(new Date(String(req.query.to)));
      conditions.push(`o.created_at <= $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT o.*
       FROM orders o
       ${where}
       ORDER BY o.created_at DESC`,
      params
    );

    res.json(await hydrateOrders(rows));
  } catch (err) {
    next(err);
  }
});

export default router;
