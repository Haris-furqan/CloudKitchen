/**
 * smoke-test.js  -  Ashir (commit this)
 *
 * Walks through EVERY route and socket event of Ashir's part and checks the
 * rules from the README: roles, validation, status codes, live events,
 * the 5-second location throttle, and ratings.
 *
 * Run (server must be running):   npm run test:smoke
 * Takes about 10 seconds (it waits for the location throttle).
 */


import { io } from 'socket.io-client';
import { API_URL, openDb, http, login, userId, createOrder, deleteOrders, sleep } from './_helpers.js';

let passed = 0;
let failed = 0;
function check(label, ok, detail = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
    console.log(`  FAIL  ${label} ${detail}`);
  }
}
const section = (t) => console.log(`\n${t}`);

function connect(token) {
  return new Promise((resolve, reject) => {
    const s = io(API_URL, { auth: { token }, transports: ['websocket'], reconnection: false });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}
const emitAck = (socket, event, payload) =>
  new Promise((resolve) => socket.timeout(3000).emit(event, payload, (err, res) => resolve(err ? { ok: false, timeout: true } : res)));
const waitFor = (socket, event, ms = 2000) =>
  new Promise((resolve) => {
    const t = setTimeout(() => { socket.off(event, h); resolve(null); }, ms);
    const h = (data) => { clearTimeout(t); resolve(data); };
    socket.once(event, h);
  });

async function main() {
  const pool = openDb();
  const created = []; // order ids to delete at the end
  const sockets = [];

  try {
    const rider1 = await login('03000000001');
    const rider2 = await login('03000000002');
    const cust1 = await login('03000000003');
    const cust2 = await login('03000000004');
    const staff = await login('03000000005');
    const rider1Id = await userId(pool, '03000000001');
    const rider2Id = await userId(pool, '03000000002');

    // clean start
    await pool.query("UPDATE orders SET status = 'cancelled' WHERE status = 'out_for_delivery'");
    await pool.query('UPDATE users SET is_online = false WHERE id = ANY($1::int[])', [[rider1Id, rider2Id]]);
    await pool.query('DELETE FROM rider_locations WHERE rider_id = ANY($1::int[])', [[rider1Id, rider2Id]]);

    /* ------------------------------------------------------------ */
    section('1. Roles and login');
    let r = await http('GET', '/api/rider/orders/available');
    check('no token -> 401', r.status === 401, `(got ${r.status})`);
    r = await http('GET', '/api/rider/orders/available', { token: cust1.token });
    check('customer on rider route -> 403', r.status === 403, `(got ${r.status})`);
    r = await http('GET', '/api/rider/orders/active', { token: staff.token });
    check('staff on rider route -> 403', r.status === 403, `(got ${r.status})`);

    /* ------------------------------------------------------------ */
    section('2. Online / offline');
    r = await http('GET', '/api/rider/online', { token: rider1.token });
    check('starts offline', r.status === 200 && r.data.is_online === false);
    r = await http('GET', '/api/rider/orders/available', { token: rider1.token });
    check('available while offline -> 403 "Go online first"', r.status === 403 && /go online first/i.test(r.data.error), JSON.stringify(r.data));
    const a0 = await createOrder(pool, { status: 'ready' });
    created.push(a0.id);
    r = await http('POST', `/api/rider/orders/${a0.id}/claim`, { token: rider1.token });
    check('claim while offline -> 403', r.status === 403, `(got ${r.status})`);
    r = await http('PATCH', '/api/rider/online', { token: rider1.token, body: { is_online: 'yes' } });
    check('is_online not a boolean -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('PATCH', '/api/rider/online', { token: rider1.token, body: {} });
    check('missing is_online -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('PATCH', '/api/rider/online', { token: rider1.token, body: { is_online: true } });
    check('go online -> 200', r.status === 200 && r.data.is_online === true);
    r = await http('PATCH', '/api/rider/online', { token: rider2.token, body: { is_online: true } });
    check('rider2 online', r.status === 200);
    r = await http('GET', '/api/rider/online', { token: rider1.token });
    check('GET online now true', r.data && r.data.is_online === true);

    /* ------------------------------------------------------------ */
    section('3. Available list');
    const b0 = await createOrder(pool, { status: 'ready' });
    const c0 = await createOrder(pool, { status: 'ready' });
    created.push(b0.id, c0.id);
    r = await http('GET', '/api/rider/orders/available', { token: rider1.token });
    check('available -> 200 list', r.status === 200 && Array.isArray(r.data));
    const ids = (r.data || []).map((o) => o.id);
    check('contains the 3 new ready orders', [a0.id, b0.id, c0.id].every((i) => ids.includes(i)));
    check('only ready + unclaimed', (r.data || []).every((o) => o.status === 'ready' && o.rider_id === null));
    const sample = (r.data || []).find((o) => o.id === a0.id) || {};
    check('order shape has all fields',
      ['id', 'status', 'total', 'payment_status', 'delivery_address', 'delivery_lat', 'delivery_lng', 'created_at', 'customer_name', 'rider_id', 'items']
        .every((k) => k in sample));
    check('numbers are numbers', typeof sample.total === 'number' && typeof sample.delivery_lat === 'number');
    check('items have name/quantity/unit_price/menu_item_id',
      Array.isArray(sample.items) && sample.items.length === 2 &&
      sample.items.every((i) => i.name && i.quantity > 0 && typeof i.unit_price === 'number' && i.menu_item_id));

    /* ------------------------------------------------------------ */
    section('4. Claim');
    r = await http('POST', '/api/rider/orders/abc/claim', { token: rider1.token });
    check('bad id -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('POST', '/api/rider/orders/99999999/claim', { token: rider1.token });
    check('unknown order -> 404', r.status === 404, `(got ${r.status})`);

    // a live "order-taken" listener on rider2 while rider1 claims
    const rider2Socket = await connect(rider2.token);
    sockets.push(rider2Socket);
    const takenP = waitFor(rider2Socket, 'order-taken');
    r = await http('POST', `/api/rider/orders/${a0.id}/claim`, { token: rider1.token });
    check('claim -> 200', r.status === 200, JSON.stringify(r.data));
    check('claimed order is out_for_delivery and mine', r.data && r.data.status === 'out_for_delivery' && r.data.rider_id === rider1Id);
    const taken = await takenP;
    check('other riders get "order-taken" live', taken && taken.orderId === a0.id, JSON.stringify(taken));

    r = await http('POST', `/api/rider/orders/${a0.id}/claim`, { token: rider2.token });
    check('rider2 claiming the same order -> 409 taken', r.status === 409 && /taken/i.test(r.data.error), JSON.stringify(r.data));
    r = await http('POST', `/api/rider/orders/${b0.id}/claim`, { token: rider1.token });
    check('rider1 second claim -> 409 active delivery', r.status === 409 && /active delivery/i.test(r.data.error), JSON.stringify(r.data));
    const hist = (await pool.query("SELECT count(*)::int n FROM order_status_history WHERE order_id=$1 AND new_status='out_for_delivery' AND changed_by=$2", [a0.id, rider1Id])).rows[0].n;
    check('claim wrote 1 status-history row', hist === 1, `(got ${hist})`);

    r = await http('GET', '/api/rider/orders/available', { token: rider1.token });
    check('claimed order left the available list', !(r.data || []).some((o) => o.id === a0.id));

    /* ------------------------------------------------------------ */
    section('5. Active delivery');
    r = await http('GET', '/api/rider/orders/active', { token: rider1.token });
    check('active = the claimed order', r.status === 200 && r.data && r.data.id === a0.id && r.data.items.length === 2);
    r = await http('GET', '/api/rider/orders/active', { token: rider2.token });
    check('other rider has no active order (null)', r.status === 200 && r.data === null, JSON.stringify(r.data));

    /* ------------------------------------------------------------ */
    section('6. Live GPS over sockets');
    const riderSocket = await connect(rider1.token);
    const cust1Socket = await connect(cust1.token);
    const cust2Socket = await connect(cust2.token);
    sockets.push(riderSocket, cust1Socket, cust2Socket);

    let ack = await emitAck(cust1Socket, 'track-order', a0.id);
    check('own customer can track-order', ack && ack.ok === true, JSON.stringify(ack));
    ack = await emitAck(cust2Socket, 'track-order', a0.id);
    check('other customer cannot track-order', ack && ack.ok === false, JSON.stringify(ack));

    const moved1 = waitFor(cust1Socket, 'rider-moved');
    const strayForCust2 = waitFor(cust2Socket, 'rider-moved', 1500);
    ack = await emitAck(riderSocket, 'rider-location', { orderId: a0.id, lat: 33.70, lng: 73.05 });
    check('rider-location accepted', ack && ack.ok === true, JSON.stringify(ack));
    const ev = await moved1;
    check('customer receives "rider-moved" with the point', ev && ev.orderId === a0.id && ev.lat === 33.70 && ev.lng === 73.05, JSON.stringify(ev));
    check('a different customer gets nothing', (await strayForCust2) === null);

    // permissions on the socket event
    await sleep(1100); // pass the 1 s per-socket gap
    ack = await emitAck(riderSocket, 'rider-location', { orderId: b0.id, lat: 33.71, lng: 73.06 });
    check("cannot send a location for someone else's / unclaimed order", ack && ack.ok === false && /not your/i.test(ack.error || ''), JSON.stringify(ack));
    ack = await emitAck(rider2Socket, 'rider-location', { orderId: a0.id, lat: 1, lng: 1 });
    check('rider2 cannot send a location for rider1\'s order', ack && ack.ok === false, JSON.stringify(ack));
    ack = await emitAck(cust1Socket, 'rider-location', { orderId: a0.id, lat: 1, lng: 1 });
    check('a customer cannot send rider-location', ack && ack.ok === false && /riders only/i.test(ack.error || ''), JSON.stringify(ack));
    await sleep(1100);
    for (const bad of [
      { orderId: a0.id, lat: 999, lng: 73 },
      { orderId: a0.id, lat: 33, lng: 'x' },
      { orderId: 'abc', lat: 33, lng: 73 },
      null,
    ]) {
      ack = await emitAck(riderSocket, 'rider-location', bad);
      check(`invalid payload rejected ${JSON.stringify(bad)}`, ack && ack.ok === false && /invalid/i.test(ack.error || ''), JSON.stringify(ack));
    }

    /* ------------------------------------------------------------ */
    section('7. Location saved at most once every 5 seconds');
    await pool.query('DELETE FROM rider_locations WHERE rider_id = $1', [rider1Id]);
    // wait until the earlier test point's throttled save is long finished
    await sleep(5200);
    await pool.query('DELETE FROM rider_locations WHERE rider_id = $1', [rider1Id]);
    const readRow = async () => (await pool.query('SELECT lat::float AS lat, lng::float AS lng FROM rider_locations WHERE rider_id = $1', [rider1Id])).rows[0];

    await sleep(1100);
    await emitAck(riderSocket, 'rider-location', { orderId: a0.id, lat: 33.7001, lng: 73.0501 }); // P1
    await sleep(400);
    let row = await readRow();
    check('first point is saved right away', row && row.lat === 33.7001, JSON.stringify(row));

    await sleep(1200);
    await emitAck(riderSocket, 'rider-location', { orderId: a0.id, lat: 33.7002, lng: 73.0502 }); // P2
    await sleep(300);
    row = await readRow();
    check('second point (1.5 s later) is NOT written yet', row && row.lat === 33.7001, JSON.stringify(row));

    await sleep(1200);
    await emitAck(riderSocket, 'rider-location', { orderId: a0.id, lat: 33.7003, lng: 73.0503 }); // P3
    await sleep(300);
    row = await readRow();
    check('third point (3 s later) is still NOT written', row && row.lat === 33.7001, JSON.stringify(row));

    await sleep(2400); // now >5 s after P1
    row = await readRow();
    check('the NEWEST point is saved once the 5 s window ends', row && row.lat === 33.7003 && row.lng === 73.0503, JSON.stringify(row));

    /* ------------------------------------------------------------ */
    section('8. GET /api/tracking/:orderId');
    r = await http('GET', `/api/tracking/${a0.id}`, { token: cust1.token });
    check('own customer gets last position', r.status === 200 && r.data && r.data.lat === 33.7003 && r.data.updated_at, JSON.stringify(r.data));
    r = await http('GET', `/api/tracking/${a0.id}`, { token: staff.token });
    check('staff may read it', r.status === 200 && r.data && r.data.lat === 33.7003);
    r = await http('GET', `/api/tracking/${a0.id}`, { token: cust2.token });
    check("another customer -> 403", r.status === 403, `(got ${r.status})`);
    r = await http('GET', `/api/tracking/${a0.id}`, { token: rider1.token });
    check('rider -> 403 (route is customer/staff only)', r.status === 403, `(got ${r.status})`);
    r = await http('GET', '/api/tracking/99999999', { token: cust1.token });
    check('unknown order -> 404', r.status === 404, `(got ${r.status})`);
    r = await http('GET', '/api/tracking/abc', { token: cust1.token });
    check('bad id -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('GET', `/api/tracking/${b0.id}`, { token: cust1.token });
    check('order not on the road yet -> null', r.status === 200 && r.data === null, JSON.stringify(r.data));

    /* ------------------------------------------------------------ */
    section('9. Deliver');
    r = await http('POST', `/api/rider/orders/${a0.id}/deliver`, { token: rider2.token, body: { cash_collected: true } });
    check("rider2 cannot deliver rider1's order -> 403", r.status === 403, `(got ${r.status})`);
    r = await http('POST', `/api/rider/orders/${a0.id}/deliver`, { token: rider1.token, body: { cash_collected: 'yes' } });
    check('cash_collected not boolean -> 400', r.status === 400, `(got ${r.status})`);
    const statusP = waitFor(cust1Socket, 'status-update');
    r = await http('POST', `/api/rider/orders/${a0.id}/deliver`, { token: rider1.token, body: { cash_collected: true } });
    check('deliver -> 200 delivered', r.status === 200 && r.data.status === 'delivered', JSON.stringify(r.data));
    check('cash collected -> payment_status paid', r.data && r.data.payment_status === 'paid');
    check('delivered_at is stored', r.data && !!r.data.delivered_at);
    const su = await statusP;
    check('customer gets "status-update" delivered live', su && su.orderId === a0.id && su.status === 'delivered', JSON.stringify(su));
    r = await http('POST', `/api/rider/orders/${a0.id}/deliver`, { token: rider1.token, body: { cash_collected: true } });
    check('delivering twice -> 409', r.status === 409, `(got ${r.status})`);
    r = await http('GET', `/api/tracking/${a0.id}`, { token: cust1.token });
    check('tracking is null after delivery', r.status === 200 && r.data === null, JSON.stringify(r.data));

    // deliver WITHOUT cash -> stays pending (shows up in the pending bill)
    r = await http('POST', `/api/rider/orders/${b0.id}/claim`, { token: rider1.token });
    check('claim next order', r.status === 200);
    r = await http('POST', `/api/rider/orders/${b0.id}/deliver`, { token: rider1.token, body: { cash_collected: false } });
    check('no cash collected -> payment_status stays pending', r.status === 200 && r.data.status === 'delivered' && r.data.payment_status === 'pending', JSON.stringify(r.data));
    r = await http('POST', `/api/rider/orders/${c0.id}/claim`, { token: rider1.token });
    check('claim third order', r.status === 200);
    r = await http('POST', `/api/rider/orders/${c0.id}/deliver`, { token: rider1.token });
    check('deliver with no body -> treated as no cash', r.status === 200 && r.data.payment_status === 'pending');

    /* ------------------------------------------------------------ */
    section('10. Failed delivery');
    const d0 = await createOrder(pool, { status: 'ready' });
    created.push(d0.id);
    r = await http('POST', `/api/rider/orders/${d0.id}/claim`, { token: rider1.token });
    check('claim order to fail', r.status === 200);
    r = await http('POST', `/api/rider/orders/${d0.id}/fail`, { token: rider1.token, body: {} });
    check('no reason -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('POST', `/api/rider/orders/${d0.id}/fail`, { token: rider1.token, body: { reason: '   ' } });
    check('blank reason -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('POST', `/api/rider/orders/${d0.id}/fail`, { token: rider1.token, body: { reason: 'x'.repeat(501) } });
    check('reason too long -> 400', r.status === 400, `(got ${r.status})`);
    r = await http('POST', `/api/rider/orders/${d0.id}/fail`, { token: rider2.token, body: { reason: 'nope' } });
    check("other rider cannot fail it -> 403", r.status === 403, `(got ${r.status})`);
    r = await http('POST', `/api/rider/orders/${d0.id}/fail`, { token: rider1.token, body: { reason: 'Customer did not answer the phone' } });
    check('fail -> 200 cancelled', r.status === 200 && r.data.status === 'cancelled', JSON.stringify(r.data));
    const failRow = (await pool.query('SELECT cancel_reason, cancelled_by FROM orders WHERE id = $1', [d0.id])).rows[0];
    check('reason stored and rider recorded', failRow.cancel_reason === 'Customer did not answer the phone' && Number(failRow.cancelled_by) === rider1Id, JSON.stringify(failRow));
    r = await http('GET', '/api/rider/orders/active', { token: rider1.token });
    check('after a failed delivery the rider is free (active = null)', r.status === 200 && r.data === null);

    /* ------------------------------------------------------------ */
    section('11. History');
    r = await http('GET', '/api/rider/orders/history', { token: rider1.token });
    check('history -> 200 list', r.status === 200 && Array.isArray(r.data));
    const hIds = (r.data || []).map((o) => o.id);
    check('contains delivered a0, b0, c0', [a0.id, b0.id, c0.id].every((i) => hIds.includes(i)));
    check('does NOT contain the failed order', !hIds.includes(d0.id));
    check('only delivered/completed', (r.data || []).every((o) => ['delivered', 'completed'].includes(o.status)));
    check("only this rider's orders", (r.data || []).every((o) => o.rider_id === rider1Id));
    const times = (r.data || []).map((o) => new Date(o.delivered_at).getTime());
    check('newest first', times.every((t, i) => i === 0 || times[i - 1] >= t));
    r = await http('GET', '/api/rider/orders/history', { token: rider2.token });
    check("rider2's history has none of rider1's orders", (r.data || []).every((o) => o.rider_id === rider2Id));

    /* ------------------------------------------------------------ */
    section('12. Ratings');
    const e0 = await createOrder(pool, { status: 'delivered', riderPhone: '03000000002', itemCount: 3 });
    const f0 = await createOrder(pool, { status: 'delivered', riderPhone: '03000000002', itemCount: 2 });
    const g0 = await createOrder(pool, { status: 'ready' });
    created.push(e0.id, f0.id, g0.id);
    const [i1, i2, i3] = e0.menuItemIds;
    const post = (token, body) => http('POST', '/api/ratings', { token, body });

    r = await post(null, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 5 }] });
    check('no token -> 401', r.status === 401, `(got ${r.status})`);
    r = await post(rider1.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 5 }] });
    check('rider cannot rate -> 403', r.status === 403, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: e0.id, ratings: [] });
    check('empty list -> 400', r.status === 400, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: e0.id });
    check('missing ratings -> 400', r.status === 400, `(got ${r.status})`);
    for (const bad of [0, 6, 3.5, '4', null, -1]) {
      r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: bad }] });
      check(`rating ${JSON.stringify(bad)} -> 400`, r.status === 400, `(got ${r.status})`);
    }
    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 5, comment: 'x'.repeat(501) }] });
    check('comment too long -> 400', r.status === 400, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 5 }, { menu_item_id: i1, rating: 4 }] });
    check('same item twice in one request -> 400', r.status === 400, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: 99999, rating: 5 }] });
    check('item not in the order -> 400', r.status === 400, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: 99999999, ratings: [{ menu_item_id: i1, rating: 5 }] });
    check('unknown order -> 404', r.status === 404, `(got ${r.status})`);
    r = await post(cust2.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 5 }] });
    check("someone else's order -> 403", r.status === 403, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: g0.id, ratings: [{ menu_item_id: g0.menuItemIds[0], rating: 5 }] });
    check('order not delivered yet -> 409', r.status === 409, `(got ${r.status})`);

    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 5, comment: 'Great' }, { menu_item_id: i2, rating: 3 }] });
    check('valid rating -> 201 saved 2', r.status === 201 && r.data.saved === 2, JSON.stringify(r.data));
    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i1, rating: 1 }] });
    check('rating the same item+order again -> 409', r.status === 409, `(got ${r.status})`);
    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i3, rating: 4 }, { menu_item_id: i1, rating: 2 }] });
    check('mixed new + duplicate -> 409', r.status === 409, `(got ${r.status})`);
    const savedI3 = (await pool.query('SELECT 1 FROM ratings WHERE order_id=$1 AND menu_item_id=$2', [e0.id, i3])).rowCount;
    check('...and NOTHING was saved (all-or-nothing)', savedI3 === 0, `(rows ${savedI3})`);
    const kept = (await pool.query('SELECT rating FROM ratings WHERE order_id=$1 AND menu_item_id=$2', [e0.id, i1])).rows[0];
    check('original rating untouched (still 5)', kept && kept.rating === 5);
    r = await post(cust1.token, { order_id: e0.id, ratings: [{ menu_item_id: i3, rating: 4, comment: '   ' }] });
    check('rating the remaining item works; blank comment -> null', r.status === 201);
    const blank = (await pool.query('SELECT comment FROM ratings WHERE order_id=$1 AND menu_item_id=$2', [e0.id, i3])).rows[0];
    check('blank comment stored as NULL', blank && blank.comment === null);

    r = await http('GET', `/api/ratings/order/${e0.id}`, { token: cust1.token });
    check('GET /order/:id lists what was rated', r.status === 200 && r.data.length === 3 && r.data.find((x) => x.menu_item_id === i1).comment === 'Great', JSON.stringify(r.data));
    r = await http('GET', `/api/ratings/order/${e0.id}`, { token: cust2.token });
    check("GET /order/:id of someone else's order -> 403", r.status === 403, `(got ${r.status})`);

    // averages: add a second rating (4) to item i1 from another delivered order
    r = await post(cust1.token, { order_id: f0.id, ratings: [{ menu_item_id: f0.menuItemIds[0], rating: 4 }] });
    check('rate another order', r.status === 201);
    const expect = (await pool.query('SELECT count(*)::int n, round(avg(rating)::numeric, 2)::float a FROM ratings WHERE menu_item_id = $1', [i1])).rows[0];
    r = await http('GET', `/api/ratings/menu/${i1}`, { token: rider1.token });
    check('GET /menu/:id (any logged-in user) -> { average, count }', r.status === 200 && r.data.count === expect.n && r.data.average === expect.a, `${JSON.stringify(r.data)} vs ${JSON.stringify(expect)}`);
    r = await http('GET', `/api/ratings/menu/${i1}`);
    check('GET /menu/:id without token -> 401', r.status === 401, `(got ${r.status})`);
    r = await http('GET', '/api/ratings/menu/99999999', { token: cust1.token });
    check('GET /menu/:id unknown item -> 404', r.status === 404, `(got ${r.status})`);
    const unrated = (await pool.query('SELECT id FROM menu_items m WHERE NOT EXISTS (SELECT 1 FROM ratings r WHERE r.menu_item_id = m.id) LIMIT 1')).rows[0];
    if (unrated) {
      r = await http('GET', `/api/ratings/menu/${unrated.id}`, { token: cust1.token });
      check('item with no ratings -> { average: 0, count: 0 }', r.status === 200 && r.data.count === 0 && r.data.average === 0, JSON.stringify(r.data));
    }
  } finally {
    sockets.forEach((s) => s.close());
    try {
      await deleteOrders(pool, created);
      await pool.query("UPDATE users SET is_online = false WHERE phone IN ('03000000001','03000000002')");
    } catch (e) {
      console.log('cleanup problem:', e.message);
    }
    await pool.end();
  }

  console.log(`\n${passed} checks passed, ${failed} failed.`);
  console.log(failed === 0 ? 'PASS' : 'FAIL');
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Test crashed:', err);
  process.exit(1);
});
