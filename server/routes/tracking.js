/**
 * routes/tracking.js  -  Ashir
 *
 * Mounted at /api/tracking.
 *
 *   GET /api/tracking/:orderId   last known { lat, lng, updated_at } of the
 *                                rider carrying that order, or null.
 *
 * Who may call it: the order's own customer, or any staff member.
 * Why it exists: so the customer's map is not empty after a page refresh.
 * (Live movement itself arrives through the `rider-moved` socket event.)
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
    console.error('[tracking]', err);
    res.status(500).json({ error: 'Server error' });
  });

router.get('/:orderId', verifyToken, requireRole('customer', 'staff'), wrap(async (req, res) => {
  if (!/^\d{1,9}$/.test(req.params.orderId) || Number(req.params.orderId) <= 0) {
    throw new HttpError(400, 'Invalid order id');
  }
  const orderId = Number(req.params.orderId);

  const { rows } = await pool.query(
    `SELECT o.customer_id, o.status, rl.lat, rl.lng, rl.updated_at
       FROM orders o
       LEFT JOIN rider_locations rl ON rl.rider_id = o.rider_id
      WHERE o.id = $1`,
    [orderId]
  );
  const row = rows[0];
  if (!row) throw new HttpError(404, 'Order not found');

  // A customer may only look at their own order.
  if (req.user.role === 'customer' && row.customer_id !== req.user.id) {
    throw new HttpError(403, 'This is not your order');
  }

  // rider_locations keeps one row per rider (their latest GPS point), which
  // can be old news from a previous delivery. Only show it while this order is
  // really on the road.
  if (row.status !== 'out_for_delivery' || row.lat === null) return res.json(null);

  res.json({ lat: Number(row.lat), lng: Number(row.lng), updated_at: row.updated_at });
}));

export default router;
