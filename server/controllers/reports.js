import pool from '../config/db.js';

const timezone = () => process.env.REPORT_TZ || 'Asia/Karachi';

export async function summary(req, res) {
  const result = await pool.query(
    `WITH bounds AS (
       SELECT CASE $1
         WHEN 'today' THEN date_trunc('day', now() AT TIME ZONE $2) AT TIME ZONE $2
         WHEN 'week' THEN now() - interval '7 days'
         ELSE now() - interval '30 days'
       END AS since
     )
     SELECT
       COALESCE((SELECT SUM(total) FROM orders, bounds WHERE status IN ('delivered', 'completed') AND delivered_at >= bounds.since), 0) AS revenue,
       COALESCE((SELECT SUM(total) FROM orders, bounds WHERE status IN ('delivered', 'completed') AND payment_status = 'paid' AND delivered_at >= bounds.since), 0) AS cash_collected,
       COALESCE((SELECT SUM(total) FROM orders WHERE status IN ('delivered', 'completed') AND payment_status = 'pending'), 0) AS pending_bill,
       (SELECT COUNT(*) FROM orders, bounds WHERE status IN ('delivered', 'completed') AND delivered_at >= bounds.since) AS delivered_orders,
       (SELECT COUNT(*) FROM orders, bounds WHERE status = 'cancelled' AND created_at >= bounds.since) AS cancelled_orders,
       (SELECT COUNT(*) FROM orders, bounds WHERE status = 'rejected' AND created_at >= bounds.since) AS rejected_orders,
       COALESCE((SELECT SUM(ABS(sm.change_qty) * i.cost_per_unit)
                   FROM stock_movements sm JOIN ingredients i ON i.id = sm.ingredient_id, bounds
                  WHERE sm.reason = 'wastage' AND sm.created_at >= bounds.since), 0) AS wastage_loss`,
    [req.query.range || 'today', timezone()]
  );
  const row = result.rows[0];
  res.json({
    revenue: Number(row.revenue), cash_collected: Number(row.cash_collected), pending_bill: Number(row.pending_bill),
    delivered_orders: Number(row.delivered_orders), cancelled_orders: Number(row.cancelled_orders),
    rejected_orders: Number(row.rejected_orders), wastage_loss: Number(row.wastage_loss),
  });
}

export async function topItems(req, res) {
  const result = await pool.query(
    `WITH bounds AS (
       SELECT CASE $1
         WHEN 'today' THEN date_trunc('day', now() AT TIME ZONE $2) AT TIME ZONE $2
         WHEN 'week' THEN now() - interval '7 days'
         ELSE now() - interval '30 days'
       END AS since
     )
     SELECT mi.id, mi.name, SUM(oi.quantity)::int AS quantity, SUM(oi.quantity * oi.unit_price) AS revenue
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       JOIN menu_items mi ON mi.id = oi.menu_item_id, bounds
      WHERE o.status IN ('delivered', 'completed') AND o.delivered_at >= bounds.since
      GROUP BY mi.id, mi.name
      ORDER BY quantity DESC, revenue DESC, mi.name
      LIMIT 5`,
    [req.query.range || 'today', timezone()]
  );
  res.json(result.rows.map((row) => ({ ...row, quantity: Number(row.quantity), revenue: Number(row.revenue) })));
}

export async function wastage(req, res) {
  const result = await pool.query(
    `WITH bounds AS (
       SELECT CASE $1
         WHEN 'today' THEN date_trunc('day', now() AT TIME ZONE $2) AT TIME ZONE $2
         WHEN 'week' THEN now() - interval '7 days'
         ELSE now() - interval '30 days'
       END AS since
     )
     SELECT i.id, i.name, i.unit, SUM(ABS(sm.change_qty)) AS quantity,
            SUM(ABS(sm.change_qty) * i.cost_per_unit) AS loss
       FROM stock_movements sm
       JOIN ingredients i ON i.id = sm.ingredient_id, bounds
      WHERE sm.reason = 'wastage' AND sm.created_at >= bounds.since
      GROUP BY i.id, i.name, i.unit
      ORDER BY loss DESC, i.name`,
    [req.query.range || 'today', timezone()]
  );
  res.json(result.rows.map((row) => ({ ...row, quantity: Number(row.quantity), loss: Number(row.loss) })));
}

export async function pending(req, res) {
  const result = await pool.query(
    `SELECT o.id, o.total, o.delivered_at, customer.name AS customer_name, customer.phone AS customer_phone,
            rider.name AS rider_name
       FROM orders o
       JOIN users customer ON customer.id = o.customer_id
       LEFT JOIN users rider ON rider.id = o.rider_id
      WHERE o.status IN ('delivered', 'completed') AND o.payment_status = 'pending'
      ORDER BY o.delivered_at DESC`,
  );
  res.json(result.rows.map((row) => ({ ...row, total: Number(row.total) })));
}
