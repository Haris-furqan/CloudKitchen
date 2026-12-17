import 'dotenv/config';
import pool from '../config/db.js';
import { changeOrderStatus, TRANSITIONS } from '../services/orderStatus.js';
import { stubCalls } from '../stubs/stock.stub.js';

const BASE = (process.env.TEST_API_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');
const TEST_ADDRESS = 'TEST ORDER (ahsan), Islamabad';
const menuPrefix = `Ahsan test ${Date.now()}`;
const failures = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await response.json(); } catch { /* A non-JSON body is still represented by the status. */ }
  return { status: response.status, data };
}

async function check(name, fn) {
  try { await fn(); console.log(`✓ ${name}`); }
  catch (error) { failures.push(name); console.error(`✗ ${name}: ${error.message}`); }
}

async function login(phone) {
  const result = await request('/api/auth/login', { method: 'POST', body: { phone, password: 'password123' } });
  assert(result.status === 200 && result.data?.token, `login returned ${result.status}`);
  return result.data.token;
}

async function userByPhone(phone) {
  const result = await pool.query('SELECT id, role FROM users WHERE phone = $1', [phone]);
  assert(result.rowCount === 1, `missing seeded user ${phone}`);
  return result.rows[0];
}

async function cleanup() {
  const orders = await pool.query(`SELECT id FROM orders WHERE delivery_address LIKE 'TEST ORDER (ahsan)%'`);
  const ids = orders.rows.map((row) => row.id);
  if (ids.length) {
    const stockExists = await pool.query(`SELECT to_regclass('public.stock_movements') AS table_name`);
    if (stockExists.rows[0].table_name) await pool.query('DELETE FROM stock_movements WHERE order_id = ANY($1::int[])', [ids]);
    await pool.query('DELETE FROM orders WHERE id = ANY($1::int[])', [ids]);
  }
  await pool.query('DELETE FROM menu_items WHERE name LIKE $1', [`${menuPrefix}%`]);
}

let customer1Token;
let customer2Token;
let staffToken;
let riderToken;
let customer1;
let customer2;
let staff;
let rider;
let menuItem;

async function createOrder({ lines, token = customer1Token } = {}) {
  const chosen = lines || [{ menu_item_id: menuItem.id, quantity: 1 }];
  const result = await request('/api/orders', {
    method: 'POST', token,
    body: { items: chosen, delivery_address: TEST_ADDRESS, delivery_lat: 33.6844, delivery_lng: 73.0479 },
  });
  assert(result.status === 201, `place order returned ${result.status}: ${result.data?.error || ''}`);
  return result.data;
}

async function setState(orderId, status, riderId = null) {
  // Ashir's claim route is not merged, so tests set claim-only states directly.
  if (status === 'out_for_delivery' && riderId) {
    await pool.query(
      `UPDATE orders SET status = 'cancelled', rider_id = NULL
        WHERE status = 'out_for_delivery' AND rider_id = $1 AND id <> $2
          AND delivery_address LIKE 'TEST ORDER (ahsan)%'`,
      [riderId, orderId]
    );
  }
  await pool.query(
    `UPDATE orders SET status = $1::varchar(20), rider_id = $2, delivered_at = CASE WHEN $1::varchar(20) IN ('delivered', 'completed') THEN now() ELSE NULL END,
                       payment_status = 'pending', cancelled_by = NULL, cancel_reason = NULL WHERE id = $3`,
    [status, riderId, orderId]
  );
}

try {
  await cleanup();
  [customer1Token, customer2Token, staffToken, riderToken] = await Promise.all([
    login('03000000003'), login('03000000004'), login('03000000005'), login('03000000001'),
  ]);
  [customer1, customer2, staff, rider] = await Promise.all([
    userByPhone('03000000003'), userByPhone('03000000004'), userByPhone('03000000005'), userByPhone('03000000001'),
  ]);
  const blocked = new Set((process.env.STUB_OUT_OF_STOCK_IDS || '').split(',').map(Number).filter(Number.isInteger));
  const menu = await request('/api/menu', { token: customer1Token });
  menuItem = menu.data.find((item) => item.in_stock && !blocked.has(Number(item.id)));
  assert(menuItem, 'no available menu item can be used by the tests');

  await check('Auth and roles protect every Ahsan router', async () => {
    const order = await createOrder();
    const cases = [
      ['/api/menu'], ['/api/menu', { method: 'POST', body: { name: `${menuPrefix} auth`, category: 'Tests', price: 1 } }],
      [`/api/menu/${menuItem.id}`, { method: 'PATCH', body: { name: menuItem.name, category: menuItem.category, price: menuItem.price } }],
      [`/api/menu/${menuItem.id}/availability`, { method: 'PATCH', body: { is_available: true } }],
      ['/api/orders', { method: 'POST', body: {} }], ['/api/orders/my'], [`/api/orders/${order.id}`],
      [`/api/orders/${order.id}/status`, { method: 'PATCH', body: { status: 'cancelled' } }],
      [`/api/orders/${order.id}/payment`, { method: 'PATCH', body: { payment_status: 'paid' } }],
      ['/api/reports/summary'], ['/api/reports/top-items'], ['/api/reports/wastage'], ['/api/reports/pending'],
    ];
    for (const [path, options = {}] of cases) assert((await request(path, options)).status === 401, `${options.method || 'GET'} ${path} did not return 401`);
    assert((await request('/api/menu', { method: 'POST', token: customer1Token, body: { name: `${menuPrefix} wrong`, category: 'Tests', price: 1 } })).status === 403, 'customer could add menu item');
    assert((await request('/api/orders', { method: 'POST', token: staffToken, body: {} })).status === 403, 'staff could place customer order');
    assert((await request('/api/reports/summary', { token: customer1Token })).status === 403, 'customer could read reports');
  });

  await check('Menu visibility, stock flags, validation and editing', async () => {
    for (const price of [0, -5, 'abc']) {
      const bad = await request('/api/menu', { method: 'POST', token: staffToken, body: { name: `${menuPrefix} bad ${price}`, category: 'Tests', price } });
      assert(bad.status === 400, `price ${price} returned ${bad.status}`);
    }
    const created = await request('/api/menu', { method: 'POST', token: staffToken, body: { name: `${menuPrefix} dish`, category: 'Tests', price: 321 } });
    assert(created.status === 201, `add returned ${created.status}`);
    const duplicate = await request('/api/menu', { method: 'POST', token: staffToken, body: { name: `${menuPrefix} DISH`, category: 'Tests', price: 400 } });
    assert(duplicate.status === 409, 'case-insensitive duplicate was accepted');
    const id = created.data.id;
    assert((await request(`/api/menu/${id}`, { method: 'PATCH', token: staffToken, body: { name: `${menuPrefix} edited`, category: 'Checks', price: 432 } })).status === 200, 'edit failed');
    assert((await request(`/api/menu/${id}/availability`, { method: 'PATCH', token: staffToken, body: { is_available: false } })).status === 200, 'hide failed');
    const customerMenu = await request('/api/menu', { token: customer1Token });
    const staffMenu = await request('/api/menu?all=true', { token: staffToken });
    assert(!customerMenu.data.some((item) => item.id === id), 'customer saw hidden item');
    assert(staffMenu.data.some((item) => item.id === id), 'staff did not see hidden item');
    assert(staffMenu.data.every((item) => typeof item.in_stock === 'boolean'), 'an item lacks in_stock');
    assert((await request(`/api/menu/${id}/availability`, { method: 'PATCH', token: staffToken, body: { is_available: true } })).status === 200, 'show failed');
  });

  await check('Order placement validates input, merges lines and trusts database prices', async () => {
    const order = await createOrder({ lines: [
      { menu_item_id: menuItem.id, quantity: 1, price: 0.01 },
      { menu_item_id: menuItem.id, quantity: 2, price: 0.01 },
    ] });
    assert(order.items.length === 1 && order.items[0].quantity === 3, 'duplicate lines were not merged');
    assert(order.total === Number(menuItem.price) * 3, 'total did not use database price');
    const invalidBodies = [
      { items: [], delivery_address: TEST_ADDRESS, delivery_lat: 33, delivery_lng: 73 },
      { items: [{ menu_item_id: menuItem.id, quantity: 0 }], delivery_address: TEST_ADDRESS, delivery_lat: 33, delivery_lng: 73 },
      { items: [{ menu_item_id: menuItem.id, quantity: 21 }], delivery_address: TEST_ADDRESS, delivery_lat: 33, delivery_lng: 73 },
      { items: [{ menu_item_id: menuItem.id, quantity: 1 }], delivery_address: '', delivery_lat: 33, delivery_lng: 73 },
    ];
    for (const body of invalidBodies) assert((await request('/api/orders', { method: 'POST', token: customer1Token, body })).status === 400, 'invalid order did not return 400');
    await request(`/api/menu/${menuItem.id}/availability`, { method: 'PATCH', token: staffToken, body: { is_available: false } });
    const hidden = await request('/api/orders', { method: 'POST', token: customer1Token, body: { items: [{ menu_item_id: menuItem.id, quantity: 1 }], delivery_address: TEST_ADDRESS, delivery_lat: 33, delivery_lng: 73 } });
    assert(hidden.status === 409, 'hidden item did not return 409');
    await request(`/api/menu/${menuItem.id}/availability`, { method: 'PATCH', token: staffToken, body: { is_available: true } });
  });

  if (blocked.size) {
    await check('Stock-stub 409 rolls back the entire order', async () => {
      const blockedItem = (await request('/api/menu', { token: customer1Token })).data.find((item) => blocked.has(Number(item.id)));
      assert(blockedItem, 'configured blocked id is not an available menu item');
      const before = Number((await pool.query('SELECT COUNT(*) FROM orders')).rows[0].count);
      const result = await request('/api/orders', { method: 'POST', token: customer1Token, body: { items: [{ menu_item_id: blockedItem.id, quantity: 1 }], delivery_address: TEST_ADDRESS, delivery_lat: 33, delivery_lng: 73 } });
      const after = Number((await pool.query('SELECT COUNT(*) FROM orders')).rows[0].count);
      assert(result.status === 409 && result.data?.items?.includes(blockedItem.name), '409 did not name the unavailable item');
      assert(before === after, 'an order row survived the rollback');
    });
  } else {
    console.log('– Stock-stub 409 skipped: set STUB_OUT_OF_STOCK_IDS');
  }

  await check('Status machine accepts every legal row and rejects wrong roles', async () => {
    const legal = [
      ['placed', 'accepted', staffToken, staff, undefined], ['placed', 'rejected', staffToken, staff, undefined],
      ['placed', 'cancelled', customer1Token, customer1, undefined], ['placed', 'cancelled', staffToken, staff, undefined],
      ['accepted', 'ready', staffToken, staff, undefined], ['accepted', 'cancelled', staffToken, staff, false],
      ['accepted', 'cancelled', staffToken, staff, true], ['ready', 'cancelled', staffToken, staff, undefined],
      ['out_for_delivery', 'delivered', riderToken, rider, undefined], ['out_for_delivery', 'cancelled', riderToken, rider, undefined],
      ['delivered', 'completed', customer1Token, customer1, undefined],
    ];
    for (const [from, to, token, _actor, cooked] of legal) {
      const order = await createOrder();
      await setState(order.id, from, from === 'out_for_delivery' ? rider.id : null);
      const before = Number((await pool.query('SELECT COUNT(*) FROM order_status_history WHERE order_id = $1', [order.id])).rows[0].count);
      const result = await request(`/api/orders/${order.id}/status`, { method: 'PATCH', token, body: { status: to, ...(cooked === undefined ? {} : { cooked }) } });
      assert(result.status === 200, `${from} -> ${to} returned ${result.status}`);
      const after = Number((await pool.query('SELECT COUNT(*) FROM order_status_history WHERE order_id = $1', [order.id])).rows[0].count);
      assert(after === before + 1, `${from} -> ${to} did not write exactly one history row`);

      const wrong = await createOrder();
      await setState(wrong.id, from, from === 'out_for_delivery' ? rider.id : null);
      const wrongToken = (from === 'placed' && to === 'cancelled') ? riderToken : (from.startsWith('out_') ? staffToken : customer2Token);
      const denied = await request(`/api/orders/${wrong.id}/status`, { method: 'PATCH', token: wrongToken, body: { status: to, ...(cooked === undefined ? {} : { cooked }) } });
      assert(denied.status === 403, `wrong role for ${from} -> ${to} returned ${denied.status}`);
    }
    const accepted = await createOrder(); await setState(accepted.id, 'accepted');
    assert((await request(`/api/orders/${accepted.id}/status`, { method: 'PATCH', token: staffToken, body: { status: 'cancelled' } })).status === 400, 'missing cooked flag did not return 400');
    const other = await createOrder();
    assert((await request(`/api/orders/${other.id}/status`, { method: 'PATCH', token: customer2Token, body: { status: 'cancelled' } })).status === 403, 'another customer changed the order');
  });

  await check('Every illegal status pair returns 409', async () => {
    const statuses = ['placed', 'accepted', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected'];
    const order = await createOrder();
    for (const from of statuses) {
      for (const to of statuses) {
        if (TRANSITIONS[from]?.[to]) continue;
        await setState(order.id, from, from === 'out_for_delivery' ? rider.id : null);
        const token = from === 'out_for_delivery' ? riderToken : from === 'delivered' ? customer1Token : staffToken;
        const result = await request(`/api/orders/${order.id}/status`, { method: 'PATCH', token, body: { status: to, cooked: false } });
        assert(result.status === 409, `${from} -> ${to} returned ${result.status}`);
      }
    }
    await setState(order.id, 'ready');
    const claimThroughPatch = await request(`/api/orders/${order.id}/status`, { method: 'PATCH', token: riderToken, body: { status: 'out_for_delivery' } });
    assert(claimThroughPatch.status === 409, 'ready -> out_for_delivery did not return 409');
  });

  await check('Stock effects match cancellation and rejection rules', async () => {
    const cases = [
      ['placed', 'rejected', staff, undefined, 'restoreStock'], ['placed', 'cancelled', customer1, undefined, 'restoreStock'],
      ['accepted', 'cancelled', staff, false, 'restoreStock'], ['accepted', 'cancelled', staff, true, 'markWastage'],
      ['ready', 'cancelled', staff, undefined, 'markWastage'], ['out_for_delivery', 'cancelled', rider, undefined, 'markWastage'],
      ['placed', 'accepted', staff, undefined, null], ['accepted', 'ready', staff, undefined, null],
    ];
    for (const [from, to, actor, cooked, expected] of cases) {
      const order = await createOrder(); await setState(order.id, from, from === 'out_for_delivery' ? rider.id : null);
      stubCalls.length = 0;
      await changeOrderStatus({ orderId: order.id, newStatus: to, user: actor, cooked });
      const effects = stubCalls.filter((call) => ['restoreStock', 'markWastage'].includes(call.fn));
      assert(expected ? effects.length === 1 && effects[0].fn === expected : effects.length === 0, `${from} -> ${to} called ${effects.map((call) => call.fn).join(', ') || 'nothing'}`);
    }
  });

  await check('Delivery cash handling and staff payment marking are correct', async () => {
    const paid = await createOrder(); await setState(paid.id, 'out_for_delivery', rider.id);
    const paidResult = await request(`/api/orders/${paid.id}/status`, { method: 'PATCH', token: riderToken, body: { status: 'delivered', cashCollected: true } });
    assert(paidResult.data.payment_status === 'paid' && paidResult.data.delivered_at, 'cash delivery was not paid/delivered');
    const pendingOrder = await createOrder(); await setState(pendingOrder.id, 'out_for_delivery', rider.id);
    const pendingResult = await request(`/api/orders/${pendingOrder.id}/status`, { method: 'PATCH', token: riderToken, body: { status: 'delivered', cashCollected: false } });
    assert(pendingResult.data.payment_status === 'pending' && pendingResult.data.delivered_at, 'no-cash delivery did not stay pending');
    const undelivered = await createOrder();
    assert((await request(`/api/orders/${undelivered.id}/payment`, { method: 'PATCH', token: staffToken, body: { payment_status: 'paid' } })).status === 409, 'undelivered order was marked paid');
    assert((await request(`/api/orders/${pendingOrder.id}/payment`, { method: 'PATCH', token: staffToken, body: { payment_status: 'paid' } })).status === 200, 'delivered order was not marked paid');
    assert((await request(`/api/orders/${pendingOrder.id}/payment`, { method: 'PATCH', token: staffToken, body: { payment_status: 'paid' } })).status === 200, 'mark-paid was not idempotent');
  });

  await check('Cancel-versus-accept race is serialized in 20 rounds', async () => {
    for (let round = 1; round <= 20; round += 1) {
      const order = await createOrder();
      const [cancel, accept] = await Promise.all([
        request(`/api/orders/${order.id}/status`, { method: 'PATCH', token: customer1Token, body: { status: 'cancelled' } }),
        request(`/api/orders/${order.id}/status`, { method: 'PATCH', token: staffToken, body: { status: 'accepted' } }),
      ]);
      assert([cancel.status, accept.status].sort().join(',') === '200,409', `round ${round} returned ${cancel.status}/${accept.status}`);
      const history = Number((await pool.query('SELECT COUNT(*) FROM order_status_history WHERE order_id = $1', [order.id])).rows[0].count);
      assert(history === 2, `round ${round} wrote ${history} history rows`);
    }
  });

  await check('Reports count delivered revenue, cancellations and pending bills', async () => {
    const before = (await request('/api/reports/summary?range=today', { token: staffToken })).data;
    const delivered = await createOrder();
    await pool.query(`UPDATE orders SET status = 'delivered', delivered_at = now(), payment_status = 'pending', rider_id = $1 WHERE id = $2`, [rider.id, delivered.id]);
    const cancelled = await createOrder();
    await pool.query(`UPDATE orders SET status = 'cancelled', cancelled_by = $1 WHERE id = $2`, [staff.id, cancelled.id]);
    const after = (await request('/api/reports/summary?range=today', { token: staffToken })).data;
    assert(after.revenue === before.revenue + delivered.total, 'delivered total was not added exactly once');
    assert(after.cancelled_orders === before.cancelled_orders + 1, 'cancelled count did not increase');
    const pendingBefore = await request('/api/reports/pending', { token: staffToken });
    assert(pendingBefore.data.some((row) => row.id === delivered.id), 'unpaid delivered order missing from pending');
    assert(after.pending_bill >= before.pending_bill + delivered.total, 'pending bill did not include delivered order');
    await request(`/api/orders/${delivered.id}/payment`, { method: 'PATCH', token: staffToken, body: { payment_status: 'paid' } });
    const pendingAfter = await request('/api/reports/pending', { token: staffToken });
    assert(!pendingAfter.data.some((row) => row.id === delivered.id), 'paid order remained in pending');
    assert((await request('/api/reports/summary?range=year', { token: staffToken })).status === 400, 'range=year did not return 400');
    assert((await request('/api/reports/top-items?range=today', { token: staffToken })).status === 200, 'top-items failed');
    assert((await request('/api/reports/wastage?range=today', { token: staffToken })).status === 200, 'wastage failed');
  });
} catch (error) {
  failures.push('test setup');
  console.error(`✗ test setup: ${error.message}`);
} finally {
  try { await cleanup(); } catch (error) { failures.push('cleanup'); console.error(`✗ cleanup: ${error.message}`); }
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed: ${failures.join(', ')}`);
  process.exit(1);
} else {
  console.log('\nAll Ahsan checks passed.');
  process.exit(0);
}
