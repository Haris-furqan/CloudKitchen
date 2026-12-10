import pool from '../config/db.js';
import { deductStock, emitNewOrder, notifyLowStock } from '../services/teamDeps.js';
import { changeOrderStatus } from '../services/orderStatus.js';
import { getOrderWithItems } from '../services/orders.js';
import { httpError } from '../utils/httpError.js';

function mergeItems(lines) {
  const merged = new Map();
  for (const line of lines) merged.set(Number(line.menu_item_id), (merged.get(Number(line.menu_item_id)) || 0) + Number(line.quantity));
  if ([...merged.values()].some((quantity) => quantity > 20)) throw httpError(400, 'The combined quantity for one item cannot exceed 20');
  return [...merged].map(([menu_item_id, quantity]) => ({ menu_item_id, quantity }));
}

export async function placeOrder(req, res) {
  const { delivery_address, delivery_lat, delivery_lng } = req.body ?? {};
  const items = mergeItems(req.body.items);
  const ids = items.map((item) => item.menu_item_id);
  const client = await pool.connect();
  let orderId;
  let lowStock = [];
  try {
    await client.query('BEGIN');
    const menu = await client.query(
      'SELECT id, name, price, is_available FROM menu_items WHERE id = ANY($1::int[]) ORDER BY id',
      [ids]
    );
    if (menu.rowCount !== ids.length) throw httpError(400, 'Some items are not on the menu');
    const hidden = menu.rows.filter((item) => !item.is_available).map((item) => item.name);
    if (hidden.length) throw httpError(409, `These items are no longer on the menu: ${hidden.join(', ')}`, { items: hidden });

    const created = await client.query(
      `INSERT INTO orders (customer_id, status, payment_status, total, delivery_address, delivery_lat, delivery_lng)
       VALUES ($1, 'placed', 'pending', 0, $2, $3, $4) RETURNING id`,
      [req.user.id, delivery_address.trim(), delivery_lat, delivery_lng]
    );
    orderId = created.rows[0].id;
    await client.query(
      `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price)
       SELECT $1, m.id, lines.quantity, m.price
         FROM unnest($2::int[], $3::int[]) AS lines(menu_item_id, quantity)
         JOIN menu_items m ON m.id = lines.menu_item_id`,
      [orderId, ids, items.map((item) => item.quantity)]
    );
    await client.query(
      `UPDATE orders SET total = (SELECT SUM(quantity * unit_price) FROM order_items WHERE order_id = $1) WHERE id = $1`,
      [orderId]
    );
    ({ lowStock = [] } = await deductStock(client, orderId, items));
    await client.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by) VALUES ($1, NULL, 'placed', $2)`,
      [orderId, req.user.id]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === 'OUT_OF_STOCK') {
      return res.status(409).json({ error: `Not enough stock for: ${error.items.join(', ')}`, items: error.items });
    }
    if (error.status === 409 && error.items) return res.status(409).json({ error: error.message, items: error.items });
    throw error;
  } finally {
    client.release();
  }

  const order = await getOrderWithItems(orderId);
  try {
    emitNewOrder(order);
    await notifyLowStock(lowStock);
  } catch (error) {
    console.error('Order saved, but a notification failed:', error.message);
  }
  res.status(201).json(order);
}

export async function listMyOrders(req, res) {
  const result = await pool.query('SELECT id FROM orders WHERE customer_id = $1 ORDER BY created_at DESC', [req.user.id]);
  res.json(await Promise.all(result.rows.map((row) => getOrderWithItems(row.id))));
}

export async function showOrder(req, res) {
  const order = await getOrderWithItems(Number(req.params.id));
  if (!order) throw httpError(404, 'Order not found');
  const allowed = req.user.role === 'staff'
    || (req.user.role === 'customer' && Number(order.customer_id) === Number(req.user.id))
    || (req.user.role === 'rider' && Number(order.rider_id) === Number(req.user.id));
  if (!allowed) throw httpError(403, 'You cannot view this order');
  res.json(order);
}

export async function updateStatus(req, res) {
  const body = req.body ?? {};
  const order = await changeOrderStatus({
    orderId: Number(req.params.id), newStatus: body.status, user: req.user,
    cooked: body.cooked, reason: body.reason, cashCollected: body.cashCollected,
  });
  res.json(order);
}

export async function markPaid(req, res) {
  const result = await pool.query(
    `UPDATE orders SET payment_status = 'paid'
      WHERE id = $1 AND status IN ('delivered', 'completed')
      RETURNING id`,
    [Number(req.params.id)]
  );
  if (!result.rowCount) {
    const exists = await pool.query('SELECT 1 FROM orders WHERE id = $1', [Number(req.params.id)]);
    if (!exists.rowCount) throw httpError(404, 'Order not found');
    throw httpError(409, 'Only a delivered order can be marked as paid');
  }
  res.json(await getOrderWithItems(Number(req.params.id)));
}
