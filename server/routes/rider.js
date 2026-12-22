/**
 * routes/rider.js  -  Ashir
 *
 * Mounted at /api/rider. Every route is for the `rider` role only.
 *
 *   GET   /api/rider/online                 current online switch   (extra, see CHANGES file)
 *   PATCH /api/rider/online                 { is_online }
 *   GET   /api/rider/orders/available       ready + unclaimed orders
 *   POST  /api/rider/orders/:id/claim       the atomic claim
 *   GET   /api/rider/orders/active          my current delivery or null
 *   POST  /api/rider/orders/:id/deliver     { cash_collected }
 *   POST  /api/rider/orders/:id/fail        { reason }
 *   GET   /api/rider/orders/history         orders I delivered, newest first
 *
 */


import express from 'express';
import pool from '../config/db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { getOrderWithItems } from '../services/orders.js';
import { changeOrderStatus } from '../services/orderStatus.js';
import { emitStatusUpdate, emitOrderTaken } from '../socket/emmiters.js';

const router = express.Router();

router.use(verifyToken, requireRole('rider'));

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Express 4 does not catch errors thrown inside async handlers, so wrap them.
const wrap = (fn) => (req, res) => fn(req, res).catch((err) => sendError(res, err));

function sendError(res, err) {
  // Our own errors carry .status. Ahsan's changeOrderStatus is expected to do
  // the same (README: "Throws 409 for an illegal change").
  const status = Number(err.status || err.statusCode || (Number.isInteger(err.code) ? err.code : NaN));
  if (status >= 400 && status < 600) return res.status(status).json({ error: err.message });
  console.error('[rider]', err);
  return res.status(500).json({ error: 'Server error' });
}

function parseId(value) {
  if (!/^\d{1,9}$/.test(String(value)) || Number(value) <= 0) {
    throw new HttpError(400, 'Invalid order id');
  }
  return Number(value);
}

const num = (v) => (v === null || v === undefined ? null : Number(v));

/**
 * Orders in the shape from README section 5:
 *   { id, status, total, payment_status, delivery_address, delivery_lat,
 *     delivery_lng, created_at, customer_name, rider_id,
 *     items: [{ menu_item_id, name, quantity, unit_price }] }
 * plus `delivered_at`, which the history page needs.
 */
async function fetchOrders(where, params, orderBy, limit) {
  const { rows } = await pool.query(
    `SELECT o.id, o.status, o.total, o.payment_status, o.delivery_address,
            o.delivery_lat, o.delivery_lng, o.created_at, o.delivered_at,
            u.name AS customer_name, o.rider_id,
            COALESCE(
              json_agg(json_build_object(
                'menu_item_id', oi.menu_item_id,
                'name',         mi.name,
                'quantity',     oi.quantity,
                'unit_price',   oi.unit_price
              ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL),
              '[]'::json
            ) AS items
       FROM orders o
       JOIN users u            ON u.id  = o.customer_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN menu_items mi  ON mi.id = oi.menu_item_id
      WHERE ${where}
      GROUP BY o.id, u.name
      ORDER BY ${orderBy}
      ${limit ? `LIMIT ${Number(limit)}` : ''}`,
    params
  );

  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    total: num(r.total),
    payment_status: r.payment_status,
    delivery_address: r.delivery_address,
    delivery_lat: num(r.delivery_lat),
    delivery_lng: num(r.delivery_lng),
    created_at: r.created_at,
    delivered_at: r.delivered_at,
    customer_name: r.customer_name,
    rider_id: r.rider_id,
    items: (r.items || []).map((i) => ({
      menu_item_id: i.menu_item_id,
      name: i.name,
      quantity: i.quantity,
      unit_price: num(i.unit_price),
    })),
  }));
}



/** The order must exist, belong to this rider and still be out for delivery. */
async function assertMyActiveOrder(orderId, riderId) {
  const { rows } = await pool.query('SELECT rider_id, status FROM orders WHERE id = $1', [orderId]);
  const o = rows[0];
  if (!o) throw new HttpError(404, 'Order not found');
  if (o.rider_id !== riderId) throw new HttpError(403, 'This order is not assigned to you');
  if (o.status !== 'out_for_delivery') throw new HttpError(409, 'This order is not out for delivery');
}

/* ------------------------------------------------------------------ */
/* online / offline                                                    */
/* ------------------------------------------------------------------ */

router.get('/online', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT is_online FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Rider not found');
  res.json({ is_online: rows[0].is_online });
}));

router.patch('/online', wrap(async (req, res) => {
  const isOnline = req.body && req.body.is_online;
  if (typeof isOnline !== 'boolean') throw new HttpError(400, 'is_online must be true or false');

  const { rows } = await pool.query(
    'UPDATE users SET is_online = $1 WHERE id = $2 RETURNING is_online',
    [isOnline, req.user.id]
  );
  if (!rows[0]) throw new HttpError(404, 'Rider not found');
  res.json({ is_online: rows[0].is_online });
}));

/* ------------------------------------------------------------------ */
/* available orders                                                    */
/* ------------------------------------------------------------------ */

router.get('/orders/available', wrap(async (req, res) => {
  const me = await pool.query('SELECT is_online FROM users WHERE id = $1', [req.user.id]);
  if (!me.rows[0]) throw new HttpError(404, 'Rider not found');
  if (!me.rows[0].is_online) throw new HttpError(403, 'Go online first');

  // Oldest ready order first, so nobody's food waits longer than needed.
  const orders = await fetchOrders(
    "o.status = 'ready' AND o.rider_id IS NULL",
    [],
    'o.created_at ASC, o.id ASC'
  );
  res.json(orders);
}));

/* ------------------------------------------------------------------ */
/* THE ATOMIC CLAIM                                                    */
/* ------------------------------------------------------------------ */
// Two rules must hold even when requests arrive at the same instant:
//   (a) one order can be taken by only ONE rider
//   (b) one rider can hold only ONE active delivery
//
// (a) is solved by a single UPDATE with the conditions in its WHERE clause.
//     If two riders run it together, PostgreSQL makes the second one wait for
//     the first to finish, then re-checks the WHERE: status is no longer
//     'ready' and rider_id is no longer NULL, so it updates 0 rows.
//
// (b) needs a "check then act" (is this rider free? then claim), which is
//     unsafe if the same rider sends two claims together. An advisory lock on
//     the rider id makes the second request wait until the first has
//     committed, so its check sees the new active delivery.

const RIDER_LOCK_NAMESPACE = 7001; // any constant; pairs with the rider id

router.post('/orders/:id/claim', wrap(async (req, res) => {
  const orderId = parseId(req.params.id);
  const riderId = req.user.id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1, $2)', [RIDER_LOCK_NAMESPACE, riderId]);

    const me = await client.query('SELECT is_online FROM users WHERE id = $1', [riderId]);
    if (!me.rows[0]) throw new HttpError(404, 'Rider not found');
    if (!me.rows[0].is_online) throw new HttpError(403, 'Go online first');

    const busy = await client.query(
      "SELECT id FROM orders WHERE rider_id = $1 AND status = 'out_for_delivery' LIMIT 1",
      [riderId]
    );
    if (busy.rowCount > 0) {
      throw new HttpError(409, 'You already have an active delivery. Finish it first');
    }

    // The one statement that decides who wins.
    const claim = await client.query(
      `UPDATE orders
          SET rider_id = $1, status = 'out_for_delivery'
        WHERE id = $2 AND status = 'ready' AND rider_id IS NULL
        RETURNING id`,
      [riderId, orderId]
    );

    if (claim.rowCount === 0) {
      // Lost the race, or the order is not claimable. Tell the rider why.
      const why = await client.query('SELECT rider_id FROM orders WHERE id = $1', [orderId]);
      if (why.rowCount === 0) throw new HttpError(404, 'Order not found');
      if (why.rows[0].rider_id !== null) throw new HttpError(409, 'Order already taken');
      throw new HttpError(409, 'Order is not available for delivery');
    }

    await client.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by)
       VALUES ($1, 'ready', 'out_for_delivery', $2)`,
      [orderId, riderId]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  // Golden rule: save first, emit after COMMIT. A socket problem must never
  // turn a successful claim into an error response.
  try {
    emitStatusUpdate(orderId, 'out_for_delivery'); // customer + kitchen
    emitOrderTaken(orderId);                       // removes it from other riders' lists
  } catch (err) {
    console.error('[rider] emit after claim failed:', err.message);
  }

  res.json(await getOrderWithItems(orderId));
}));

/* ------------------------------------------------------------------ */
/* active delivery, deliver, fail, history                              */
/* ------------------------------------------------------------------ */

router.get('/orders/active', wrap(async (req, res) => {
  const list = await fetchOrders(
    "o.rider_id = $1 AND o.status = 'out_for_delivery'",
    [req.user.id],
    'o.id DESC',
    1
  );
  res.json(list[0] || null);
}));

router.post('/orders/:id/deliver', wrap(async (req, res) => {
  const orderId = parseId(req.params.id);
  const cash = req.body ? req.body.cash_collected : undefined;
  if (cash !== undefined && typeof cash !== 'boolean') {
    throw new HttpError(400, 'cash_collected must be true or false');
  }

  await assertMyActiveOrder(orderId, req.user.id);

  // Ahsan's function: checks the status table, sets delivered_at, marks the
  // payment as paid when cash was collected, writes history, then emits.
  const updated = await changeOrderStatus({
    orderId,
    newStatus: 'delivered',
    user: req.user,
    cashCollected: cash === true,
  });
  res.json(updated);
}));

router.post('/orders/:id/fail', wrap(async (req, res) => {
  const orderId = parseId(req.params.id);
  const reason = req.body && typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) throw new HttpError(400, 'Please give a reason for the failed delivery');
  if (reason.length > 500) throw new HttpError(400, 'Reason is too long (500 characters max)');

  await assertMyActiveOrder(orderId, req.user.id);

  // cooked: true  -> the food was already made, so it is WASTAGE, not restored.
  const updated = await changeOrderStatus({
    orderId,
    newStatus: 'cancelled',
    user: req.user,
    cooked: true,
    reason,
  });
  res.json(updated);
}));

router.get('/orders/history', wrap(async (req, res) => {
  const list = await fetchOrders(
    "o.rider_id = $1 AND o.status IN ('delivered', 'completed')",
    [req.user.id],
    'o.delivered_at DESC NULLS LAST, o.id DESC',
    100
  );
  res.json(list);
}));

export default router;
