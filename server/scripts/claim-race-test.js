/**
 * claim-race-test.js  -  Ashir (commit this)
 *
 * Proves the claim is atomic. It fires requests at the SAME MOMENT and checks:
 *
 *   Test A  two riders claim ONE order            -> exactly one 200, one 409
 *   Test B  ONE rider claims TWO orders together  -> exactly one 200, one 409
 *   Test C  ten claims on one order at once       -> exactly one 200 in total
 *
 * Each test is repeated (default 20 rounds) because a race bug can hide on
 * any single run.
 *
 * Run (server must be running):   npm run test:claim
 *                          more:  node scripts/claim-race-test.js 50
 */


import { openDb, http, login, userId, createOrder, deleteOrders } from './_helpers.js';

const ROUNDS = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : 20;

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) {
    failures += 1;
    console.log(`  FAIL  ${label} ${detail}`);
  }
  return ok;
}

const claim = (rider, orderId) => http('POST', `/api/rider/orders/${orderId}/claim`, { token: rider.token });

async function main() {
  const pool = openDb();
  try {
    const r1 = await login('03000000001');
    const r2 = await login('03000000002');
    const ids = [await userId(pool, '03000000001'), await userId(pool, '03000000002')];

    for (const r of [r1, r2]) {
      const res = await http('PATCH', '/api/rider/online', { token: r.token, body: { is_online: true } });
      if (res.status !== 200) throw new Error('Could not set rider online');
    }

    // start clean: nobody is carrying anything
    await pool.query(
      "UPDATE orders SET status = 'cancelled' WHERE rider_id = ANY($1::int[]) AND status = 'out_for_delivery'",
      [ids]
    );

    /* ---------------- Test A ---------------- */
    let aFail = 0;
    for (let i = 1; i <= ROUNDS; i += 1) {
      const { id } = await createOrder(pool, { status: 'ready' });
      const [a, b] = await Promise.all([claim(r1, id), claim(r2, id)]);
      const codes = [a.status, b.status].sort();
      const dbRow = (await pool.query('SELECT rider_id, status FROM orders WHERE id = $1', [id])).rows[0];
      const hist = (await pool.query(
        "SELECT count(*)::int AS n FROM order_status_history WHERE order_id = $1 AND new_status = 'out_for_delivery'", [id]
      )).rows[0].n;

      const ok =
        check(`A round ${i}: one winner, one 409`, codes[0] === 200 && codes[1] === 409, `(got ${codes})`) &&
        check(`A round ${i}: order has exactly one rider`, ids.includes(dbRow.rider_id) && dbRow.status === 'out_for_delivery') &&
        check(`A round ${i}: exactly one history row`, hist === 1, `(got ${hist})`);
      if (!ok) aFail += 1;
      await deleteOrders(pool, [id]);
    }
    console.log(`Test A  two riders, one order        : ${ROUNDS - aFail}/${ROUNDS} rounds correct`);

    /* ---------------- Test B ---------------- */
    let bFail = 0;
    for (let i = 1; i <= ROUNDS; i += 1) {
      const o1 = await createOrder(pool, { status: 'ready' });
      const o2 = await createOrder(pool, { status: 'ready' });
      const [a, b] = await Promise.all([claim(r1, o1.id), claim(r1, o2.id)]);
      const codes = [a.status, b.status].sort();
      const active = (await pool.query(
        "SELECT count(*)::int AS n FROM orders WHERE rider_id = $1 AND status = 'out_for_delivery'", [ids[0]]
      )).rows[0].n;

      const ok =
        check(`B round ${i}: one 200 and one 409`, codes[0] === 200 && codes[1] === 409, `(got ${codes})`) &&
        check(`B round ${i}: rider holds exactly 1 delivery`, active === 1, `(holds ${active})`);
      if (!ok) bFail += 1;
      await deleteOrders(pool, [o1.id, o2.id]);
    }
    console.log(`Test B  one rider, two orders        : ${ROUNDS - bFail}/${ROUNDS} rounds correct`);

    /* ---------------- Test C ---------------- */
    let cFail = 0;
    for (let i = 1; i <= ROUNDS; i += 1) {
      const { id } = await createOrder(pool, { status: 'ready' });
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, k) => claim(k % 2 === 0 ? r1 : r2, id))
      );
      const wins = results.filter((r) => r.status === 200).length;
      const losses = results.filter((r) => r.status === 409).length;
      const ok = check(`C round ${i}: 1 win and 9 conflicts`, wins === 1 && losses === 9, `(wins ${wins}, 409s ${losses})`);
      if (!ok) cFail += 1;
      await deleteOrders(pool, [id]);
    }
    console.log(`Test C  ten claims, one order        : ${ROUNDS - cFail}/${ROUNDS} rounds correct`);

    console.log(failures === 0 ? '\nPASS: the claim is atomic.' : `\nFAIL: ${failures} check(s) failed.`);
  } finally {
    await pool.end();
  }
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Test crashed:', err.message);
  process.exit(1);
});
