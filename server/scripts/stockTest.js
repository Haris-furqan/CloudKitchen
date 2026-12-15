// Run from server/:  node scripts/stockTest.js
// Proves: two parallel orders for the last portion -> only one succeeds,
// restoring works once and only once, and wastage keeps stock unchanged.
import "dotenv/config";
import pool from "../config/db.js";
import { deductStock, restoreStock, markWastage } from "../services/stock.js";

const stockOf = async (id) =>
  Number((await pool.query("SELECT stock_qty FROM ingredients WHERE id = $1", [id])).rows[0].stock_qty);

async function tryOrder(orderId, menuId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await deductStock(client, orderId, [{ menu_item_id: menuId, quantity: 1 }]);
    await client.query("COMMIT");
    return "SUCCESS";
  } catch (err) {
    await client.query("ROLLBACK");
    return err.code === "OUT_OF_STOCK" ? "OUT_OF_STOCK" : "ERROR: " + err.message;
  } finally {
    client.release();
  }
}

async function inTx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await fn(client);
    await client.query("COMMIT");
  } finally {
    client.release();
  }
}

const ids = {};
try {
  // ---- setup: one ingredient with stock for exactly ONE portion ----
  ids.user = (await pool.query(
    "INSERT INTO users (name, phone, password_hash, role) VALUES ('Stock Test','03999999999','x','customer') RETURNING id")).rows[0].id;
  ids.menu = (await pool.query(
    "INSERT INTO menu_items (name, category, price) VALUES ('STOCK TEST ITEM','test',100) RETURNING id")).rows[0].id;
  ids.ing = (await pool.query(
    "INSERT INTO ingredients (name, unit, stock_qty, low_stock_threshold) VALUES ('STOCK TEST ING','pcs',1,0) RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO recipe_items (menu_item_id, ingredient_id, qty_required) VALUES ($1,$2,1)", [ids.menu, ids.ing]);
  const mkOrder = async () => (await pool.query(
    "INSERT INTO orders (customer_id, total, delivery_address) VALUES ($1, 100, 'test') RETURNING id", [ids.user])).rows[0].id;
  ids.o1 = await mkOrder();
  ids.o2 = await mkOrder();

  // ---- test 1: two parallel orders, one portion ----
  const results = await Promise.all([tryOrder(ids.o1, ids.menu), tryOrder(ids.o2, ids.menu)]);
  console.log("1. parallel orders:", results, "(expect one SUCCESS, one OUT_OF_STOCK)");
  console.log("   stock now:", await stockOf(ids.ing), "(expect 0)");

  // ---- test 2: restore works once, never twice ----
  const winner = results[0] === "SUCCESS" ? ids.o1 : ids.o2;
  await inTx((c) => restoreStock(c, winner));
  await inTx((c) => restoreStock(c, winner)); // second call must do nothing
  console.log("2. after restoring twice:", await stockOf(ids.ing), "(expect 1, not 2)");

  // ---- test 3: wastage keeps stock the same ----
  await inTx((c) => deductStock(c, ids.o2, [{ menu_item_id: ids.menu, quantity: 1 }]));
  await inTx((c) => markWastage(c, ids.o2));
  const w = await pool.query("SELECT reason FROM stock_movements WHERE order_id = $1", [ids.o2]);
  console.log("3. stock after wastage:", await stockOf(ids.ing), "(expect 0), reasons:", w.rows.map((r) => r.reason));
} catch (err) {
  console.error("Test crashed:", err);
} finally {
  await pool.query("DELETE FROM stock_movements WHERE ingredient_id = $1", [ids.ing ?? 0]);
  await pool.query("DELETE FROM orders WHERE customer_id = $1", [ids.user ?? 0]);
  await pool.query("DELETE FROM recipe_items WHERE menu_item_id = $1", [ids.menu ?? 0]);
  await pool.query("DELETE FROM menu_items WHERE id = $1", [ids.menu ?? 0]);
  await pool.query("DELETE FROM ingredients WHERE id = $1", [ids.ing ?? 0]);
  await pool.query("DELETE FROM users WHERE id = $1", [ids.user ?? 0]);
  await pool.end();
  console.log("cleaned up test data");
}           