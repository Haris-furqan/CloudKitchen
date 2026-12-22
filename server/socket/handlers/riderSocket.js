/**
 * socket/handlers/riderSocket.js  -  Ashir
 *
 * Exports registerRiderHandlers(io, socket). Haris's socket/index.js calls it
 * once for every connected socket, AFTER it has set socket.user = { id, role }.
 *
 * Event handled (client -> server):
 *   rider-location   { orderId, lat, lng }      sent by the rider's phone every ~4 s
 *
 * For every valid event the server:
 *   1. checks the sender is a rider AND that this order is theirs and
 *      out_for_delivery  (the database is asked once, then remembered)
 *   2. re-sends the point to the customer:  emitRiderMoved(orderId, lat, lng)
 *   3. saves it into rider_locations, at most once every 5 seconds per rider
 */


import pool from '../../config/db.js';
import { emitRiderMoved } from '../emmiters.js';


const SAVE_EVERY_MS = 5000;     // DB write limit per rider
const ALLOW_TTL_MS = 60 * 1000; // how long a "yes, this is your order" answer is trusted
const DENY_TTL_MS = 5 * 1000;   // how long a "no" answer is remembered (stops DB spam)
const MIN_GAP_MS = 1000;        // faster than this per socket is dropped (app sends every ~4 s)
const MAX_CACHE = 50;

/* ------------------------------------------------------------------ */
/* 1. "Is this order really this rider's?"  (cached in memory)         */
/* ------------------------------------------------------------------ */

function makeAuthChecker(riderId) {
  const cache = new Map(); // orderId -> { promise, expires }

  return async function isMyActiveOrder(orderId) {
    const now = Date.now();

    if (cache.size > MAX_CACHE) {
      for (const [id, entry] of cache) if (entry.expires <= now) cache.delete(id);
    }

    const hit = cache.get(orderId);
    if (hit && hit.expires > now) return hit.promise; // no database query

    const promise = pool
      .query(
        "SELECT 1 FROM orders WHERE id = $1 AND rider_id = $2 AND status = 'out_for_delivery'",
        [orderId, riderId]
      )
      .then((r) => r.rowCount > 0);

    // While the query runs, later events reuse the same promise.
    const entry = { promise, expires: now + ALLOW_TTL_MS };
    cache.set(orderId, entry);

    try {
      const allowed = await promise;
      entry.expires = Date.now() + (allowed ? ALLOW_TTL_MS : DENY_TTL_MS);
      return allowed;
    } catch (err) {
      cache.delete(orderId); // do not cache a failure
      throw err;
    }
  };
}

/* ------------------------------------------------------------------ */
/* 3. Save to rider_locations, at most once per 5 s per rider           */
/* ------------------------------------------------------------------ */

const saveState = new Map(); // riderId -> { lastSavedAt, pending, timer }

async function writeLocation(riderId, lat, lng) {
  await pool.query(
    `INSERT INTO rider_locations (rider_id, lat, lng, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (rider_id) DO UPDATE
       SET lat = EXCLUDED.lat, lng = EXCLUDED.lng, updated_at = now()`,
    [riderId, lat, lng]
  );
}

function saveThrottled(riderId, lat, lng) {
  let st = saveState.get(riderId);
  if (!st) {
    st = { lastSavedAt: 0, pending: null, timer: null };
    saveState.set(riderId, st);
  }

  st.pending = { lat, lng }; // always remember the newest point
  if (st.timer) return;      // a save is already scheduled; it will use st.pending

  const run = () => {
    st.timer = null;
    const wait = st.lastSavedAt + SAVE_EVERY_MS - Date.now();
    if (wait > 0) {
      // fired a hair early, wait the remaining time
      st.timer = setTimeout(run, wait);
      if (st.timer.unref) st.timer.unref();
      return;
    }
    const point = st.pending;
    st.pending = null;
    if (!point) return;
    st.lastSavedAt = Date.now();
    writeLocation(riderId, point.lat, point.lng).catch((err) =>
      console.error('[riderSocket] saving location failed:', err.message)
    );
  };

  // Save now if the last save is old enough, otherwise at the 5 s mark.
  // (So the LAST position before the rider stops is not lost either.)
  const wait = Math.max(0, st.lastSavedAt + SAVE_EVERY_MS - Date.now());
  st.timer = setTimeout(run, wait);
  if (st.timer.unref) st.timer.unref();
}

/* ------------------------------------------------------------------ */
/* the socket handler                                                  */
/* ------------------------------------------------------------------ */

function parsePayload(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const orderId = Number(payload.orderId);
  const { lat, lng } = payload;
  if (!Number.isInteger(orderId) || orderId <= 0) return null;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) return null;
  return { orderId, lat, lng };
}

function registerRiderHandlers(io, socket) {
  let isMyActiveOrder = null; // built lazily, only for riders
  let lastAcceptedAt = 0;

  socket.on('rider-location', async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const user = socket.user;
      if (!user || user.role !== 'rider') return reply({ ok: false, error: 'Riders only' });

      const point = parsePayload(payload);
      if (!point) return reply({ ok: false, error: 'Invalid location' });

      const now = Date.now();
      if (now - lastAcceptedAt < MIN_GAP_MS) return reply({ ok: true, throttled: true });

      if (!isMyActiveOrder) isMyActiveOrder = makeAuthChecker(user.id);
      if (!(await isMyActiveOrder(point.orderId))) {
        return reply({ ok: false, error: 'This is not your active delivery' });
      }

      lastAcceptedAt = now;
      emitRiderMoved(point.orderId, point.lat, point.lng); // 2. tell the customer
      saveThrottled(user.id, point.lat, point.lng);        // 3. remember it
      reply({ ok: true });
    } catch (err) {
      console.error('[riderSocket] rider-location failed:', err.message);
      reply({ ok: false, error: 'Server error' });
    }
  });
}

export { registerRiderHandlers };
