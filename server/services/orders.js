import pool from '../config/db.js';

export async function getOrderWithItems(orderId, client = pool) {
  const result = await client.query(
    `SELECT o.id, o.status, o.total, o.payment_status, o.delivery_address,
            o.delivery_lat, o.delivery_lng, o.created_at, o.delivered_at,
            o.cancel_reason, o.customer_id, o.rider_id,
            customer.name AS customer_name, customer.phone AS customer_phone,
            rider.name AS rider_name,
            COALESCE((
              SELECT json_agg(json_build_object(
                'menu_item_id', oi.menu_item_id,
                'name', mi.name,
                'quantity', oi.quantity,
                'unit_price', oi.unit_price
              ) ORDER BY oi.id)
              FROM order_items oi
              JOIN menu_items mi ON mi.id = oi.menu_item_id
              WHERE oi.order_id = o.id
            ), '[]'::json) AS items,
            COALESCE((
              SELECT json_agg(json_build_object(
                'old_status', h.old_status,
                'new_status', h.new_status,
                'changed_by', h.changed_by,
                'changed_at', h.changed_at
              ) ORDER BY h.id)
              FROM order_status_history h
              WHERE h.order_id = o.id
            ), '[]'::json) AS history
       FROM orders o
       JOIN users customer ON customer.id = o.customer_id
       LEFT JOIN users rider ON rider.id = o.rider_id
      WHERE o.id = $1`,
    [orderId]
  );
  if (!result.rowCount) return null;
  const row = result.rows[0];
  return {
    ...row,
    total: Number(row.total),
    delivery_lat: row.delivery_lat == null ? null : Number(row.delivery_lat),
    delivery_lng: row.delivery_lng == null ? null : Number(row.delivery_lng),
    items: row.items.map((item) => ({ ...item, unit_price: Number(item.unit_price) })),
  };
}
