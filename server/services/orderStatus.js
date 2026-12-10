import pool from '../config/db.js';
import { emitOrderTaken, emitReadyOrder, emitStatusUpdate, markWastage, restoreStock } from './teamDeps.js';
import { getOrderWithItems } from './orders.js';
import { httpError } from '../utils/httpError.js';

// The transition table is the README contract. Anything not listed is a conflict.
export const TRANSITIONS = {
  placed: { accepted: ['staff'], rejected: ['staff'], cancelled: ['customer', 'staff'] },
  accepted: { ready: ['staff'], cancelled: ['staff'] },
  ready: { cancelled: ['staff'] },
  out_for_delivery: { delivered: ['rider'], cancelled: ['rider'] },
  delivered: { completed: ['customer'] },
};

export function stockEffect(from, to, cooked) {
  if (from === 'placed' && (to === 'rejected' || to === 'cancelled')) return 'restore';
  if (from === 'accepted' && to === 'cancelled') return cooked ? 'wastage' : 'restore';
  if ((from === 'ready' || from === 'out_for_delivery') && to === 'cancelled') return 'wastage';
  return null;
}

export async function changeOrderStatus({ orderId, newStatus, user, cooked, reason, cashCollected }) {
  if (!Number.isInteger(Number(orderId)) || Number(orderId) < 1) throw httpError(400, 'Order id must be a positive integer');
  if (!user?.id || !user?.role) throw httpError(401, 'Not logged in');
  if (reason !== undefined && (typeof reason !== 'string' || reason.length > 500)) throw httpError(400, 'Reason must be at most 500 characters');

  const client = await pool.connect();
  let oldStatus;
  try {
    await client.query('BEGIN');
    // Every status change locks the order first; Haris's stock functions lock ingredients second.
    // Keeping that order everywhere prevents two transactions from deadlocking each other.
    const current = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [Number(orderId)]);
    if (!current.rowCount) throw httpError(404, 'Order not found');
    const order = current.rows[0];
    oldStatus = order.status;

    if (newStatus === 'out_for_delivery') throw httpError(409, 'Riders take orders with the claim button');
    const roles = TRANSITIONS[oldStatus]?.[newStatus];
    if (!roles) throw httpError(409, `Cannot change an order from ${oldStatus} to ${newStatus}`);
    if (!roles.includes(user.role)) throw httpError(403, 'Not allowed for your role');
    if (user.role === 'customer' && Number(order.customer_id) !== Number(user.id)) throw httpError(403, 'This is not your order');
    if (user.role === 'rider' && Number(order.rider_id) !== Number(user.id)) throw httpError(403, 'This delivery is assigned to another rider');
    if (oldStatus === 'accepted' && newStatus === 'cancelled' && typeof cooked !== 'boolean') {
      throw httpError(400, 'Say whether the food was already cooked');
    }

    await client.query(
      `UPDATE orders
          SET status = $1::varchar(20),
              delivered_at = CASE WHEN $1::varchar(20) = 'delivered' THEN now() ELSE delivered_at END,
              payment_status = CASE WHEN $1::varchar(20) = 'delivered' AND $2 = true THEN 'paid' ELSE payment_status END,
              cancelled_by = CASE WHEN $1::varchar(20) IN ('cancelled', 'rejected') THEN $3 ELSE cancelled_by END,
              cancel_reason = CASE WHEN $1::varchar(20) IN ('cancelled', 'rejected') THEN $4 ELSE cancel_reason END
        WHERE id = $5`,
      [newStatus, cashCollected === true, user.id, reason?.trim() || null, Number(orderId)]
    );

    const effect = stockEffect(oldStatus, newStatus, cooked);
    if (effect === 'restore') await restoreStock(client, Number(orderId));
    if (effect === 'wastage') await markWastage(client, Number(orderId));
    await client.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by) VALUES ($1, $2, $3, $4)`,
      [Number(orderId), oldStatus, newStatus, user.id]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const order = await getOrderWithItems(Number(orderId));
  try {
    emitStatusUpdate(Number(orderId), newStatus);
    if (newStatus === 'ready') emitReadyOrder(order);
    if (oldStatus === 'ready' && newStatus === 'cancelled') emitOrderTaken(Number(orderId));
  } catch (error) {
    console.error('Order saved, but the socket notification failed:', error.message);
  }
  return order;
}
