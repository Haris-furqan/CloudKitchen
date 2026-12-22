/**
 * routes/ratings.js  -  Ashir
 *
 * Mounted at /api/ratings.
 *
 *   POST /api/ratings                 customer. { order_id, ratings:[{ menu_item_id, rating, comment }] }
 *   GET  /api/ratings/menu/:menuItemId  any logged-in user. { average, count }
 *   GET  /api/ratings/order/:orderId    customer (own order). what was already rated  (extra, see CHANGES file)
 */


import express from 'express';
import pool from '../config/db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error('[ratings]', err);
    res.status(500).json({ error: 'Server error' });
  });

function parseId(value, label) {
  const s = String(value);
  if (!/^\d{1,9}$/.test(s) || Number(s) <= 0) throw new HttpError(400, `Invalid ${label}`);
  return Number(s);
}

/* ------------------------------------------------------------------ */

router.post('/', verifyToken, requireRole('customer'), wrap(async (req, res) => {
  const body = req.body || {};
  const orderId = parseId(body.order_id, 'order_id');

  if (!Array.isArray(body.ratings) || body.ratings.length === 0) {
    throw new HttpError(400, 'ratings must be a non-empty list');
  }
  if (body.ratings.length > 50) throw new HttpError(400, 'Too many ratings in one request');

  // validate every entry before touching the database
  const clean = [];
  const seen = new Set();
  for (const r of body.ratings) {
    if (!r || typeof r !== 'object') throw new HttpError(400, 'Each rating must be an object');
    const menuItemId = parseId(r.menu_item_id, 'menu_item_id');
    if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) {
      throw new HttpError(400, 'rating must be a whole number from 1 to 5');
    }
    let comment = null;
    if (r.comment !== undefined && r.comment !== null) {
      if (typeof r.comment !== 'string') throw new HttpError(400, 'comment must be text');
      comment = r.comment.trim() || null;
      if (comment && comment.length > 500) throw new HttpError(400, 'comment is too long (500 characters max)');
    }
    if (seen.has(menuItemId)) throw new HttpError(400, 'Each item can be rated only once per request');
    seen.add(menuItemId);
    clean.push({ menuItemId, rating: r.rating, comment });
  }

  // the order must be this customer's own and already delivered
  const ord = await pool.query('SELECT customer_id, status FROM orders WHERE id = $1', [orderId]);
  const order = ord.rows[0];
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.customer_id !== req.user.id) throw new HttpError(403, 'This is not your order');
  if (order.status !== 'delivered' && order.status !== 'completed') {
    throw new HttpError(409, 'You can rate an order only after it is delivered');
  }

  // only items that were really in the order can be rated
  const inOrder = await pool.query('SELECT DISTINCT menu_item_id FROM order_items WHERE order_id = $1', [orderId]);
  const allowed = new Set(inOrder.rows.map((r) => r.menu_item_id));
  for (const c of clean) {
    if (!allowed.has(c.menuItemId)) throw new HttpError(400, `Item ${c.menuItemId} is not part of this order`);
  }

  // One INSERT = all-or-nothing. If any item was already rated, the unique
  // (order_id, menu_item_id) rule fails and NOTHING is saved.
  try {
    await pool.query(
      `INSERT INTO ratings (order_id, menu_item_id, rating, comment)
       SELECT $1, t.menu_item_id, t.rating, t.comment
         FROM unnest($2::int[], $3::int[], $4::text[]) AS t(menu_item_id, rating, comment)`,
      [orderId, clean.map((c) => c.menuItemId), clean.map((c) => c.rating), clean.map((c) => c.comment)]
    );
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'You already rated one of these items for this order');
    throw err;
  }

  res.status(201).json({ ok: true, saved: clean.length });
}));

router.get('/menu/:menuItemId', verifyToken, wrap(async (req, res) => {
  const menuItemId = parseId(req.params.menuItemId, 'menu item id');

  const exists = await pool.query('SELECT 1 FROM menu_items WHERE id = $1', [menuItemId]);
  if (exists.rowCount === 0) throw new HttpError(404, 'Menu item not found');

  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count,
            COALESCE(ROUND(AVG(rating)::numeric, 2), 0)::float AS average
       FROM ratings WHERE menu_item_id = $1`,
    [menuItemId]
  );
  res.json({ average: rows[0].average, count: rows[0].count });
}));

router.get('/order/:orderId', verifyToken, requireRole('customer'), wrap(async (req, res) => {
  const orderId = parseId(req.params.orderId, 'order id');

  const ord = await pool.query('SELECT customer_id FROM orders WHERE id = $1', [orderId]);
  if (!ord.rows[0]) throw new HttpError(404, 'Order not found');
  if (ord.rows[0].customer_id !== req.user.id) throw new HttpError(403, 'This is not your order');

  const { rows } = await pool.query(
    'SELECT menu_item_id, rating, comment FROM ratings WHERE order_id = $1 ORDER BY menu_item_id',
    [orderId]
  );
  res.json(rows);
}));

export default router;
