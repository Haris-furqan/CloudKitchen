import pool from "../config/db.js";

// Active orders for the kitchen screen: placed, accepted and ready,
// oldest first, in the shared order object shape.
export async function listKitchenOrders(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.status, o.total, o.payment_status,
              o.delivery_address, o.delivery_lat, o.delivery_lng,
              o.created_at, o.rider_id,
              u.name AS customer_name, u.phone AS customer_phone,
              rd.name AS rider_name, rd.phone AS rider_phone,
              COALESCE(
                json_agg(
                  json_build_object(
                    'menu_item_id', oi.menu_item_id,
                    'name', m.name,
                    'quantity', oi.quantity,
                    'unit_price', oi.unit_price
                  ) ORDER BY oi.id
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'
              ) AS items
       FROM orders o
       JOIN users u ON u.id = o.customer_id
       LEFT JOIN users rd ON rd.id = o.rider_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN menu_items m ON m.id = oi.menu_item_id
       WHERE o.status IN ('placed', 'accepted', 'ready')
       GROUP BY o.id, u.name, u.phone, rd.name, rd.phone
       ORDER BY o.created_at ASC, o.id ASC`
    );
    res.status(200).send({ orders: rows });
  } catch (err) {
    next(err);
  }
}