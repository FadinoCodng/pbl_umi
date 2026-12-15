import { Router } from 'express';
import { pool } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(requireAdmin);

router.get('/summary', async (req, res, next) => {
  try {
    const conditions = ["status = 'completed'"];
    const params = [];

    if (req.query.from) {
      params.push(new Date(String(req.query.from)));
      conditions.push(`created_at >= $${params.length}`);
    }
    if (req.query.to) {
      params.push(new Date(String(req.query.to)));
      conditions.push(`created_at <= $${params.length}`);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const { rows } = await pool.query(
      `SELECT id, total, subtotal, delivery_fee, service_type, items
       FROM orders ${where}`,
      params
    );

    let totalRevenue = 0;
    const byServiceType = { dineIn: 0, takeaway: 0, delivery: 0 };
    const productStats = new Map();

    for (const row of rows) {
      totalRevenue += row.total;
      byServiceType[row.service_type] =
        (byServiceType[row.service_type] || 0) + 1;

      const items = Array.isArray(row.items) ? row.items : [];
      for (const item of items) {
        const key = item.productId || item.name;
        const current = productStats.get(key) || {
          productId: item.productId,
          name: item.name,
          qty: 0,
          revenue: 0,
        };
        current.qty += Number(item.qty || 0);
        current.revenue += Number(item.unitPrice || 0) * Number(item.qty || 0);
        productStats.set(key, current);
      }
    }

    const topProducts = [...productStats.values()]
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);

    res.json({
      completedOrders: rows.length,
      totalRevenue,
      byServiceType,
      topProducts,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
