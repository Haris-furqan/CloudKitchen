import pool from "../config/db.js";
import { emitLowStock } from "../socket/emmiters.js";

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Deduct ingredients for an order. MUST be called inside a transaction
 * (client already did BEGIN). items = [{ menu_item_id, quantity }].
 * Returns { lowStock: [...] }. Throws err.code = "OUT_OF_STOCK" (err.items = names).
 */
export async function deductStock(client, orderId, items) {
  if (!Array.isArray(items) || items.length === 0) return { lowStock: [] };

  // 1. How many of each menu item were ordered (merge duplicates).
  const qtyByMenu = new Map();
  for (const it of items) {
    const id = Number(it.menu_item_id);
    qtyByMenu.set(id, (qtyByMenu.get(id) || 0) + Number(it.quantity));
  }

  // 2. Recipes for those items.
  const { rows: recipe } = await client.query(
    `SELECT menu_item_id, ingredient_id, qty_required
     FROM recipe_items WHERE menu_item_id = ANY($1)`,
    [[...qtyByMenu.keys()]]
  );

  // 3. Total needed per ingredient (recipe qty x order qty, summed).
  const needed = new Map();
  for (const r of recipe) {
    const add = Number(r.qty_required) * qtyByMenu.get(r.menu_item_id);
    needed.set(r.ingredient_id, round2((needed.get(r.ingredient_id) || 0) + add));
  }
  if (needed.size === 0) return { lowStock: [] }; // items without recipes

  // 4. Lock the ingredient rows. Sorted by id so two orders can never deadlock.
  const ids = [...needed.keys()].sort((a, b) => a - b);
  const { rows: locked } = await client.query(
    `SELECT id, name, unit, stock_qty, low_stock_threshold
     FROM ingredients WHERE id = ANY($1) ORDER BY id FOR UPDATE`,
    [ids]
  );

  // 5. Enough of everything? If not, fail the whole order.
  const short = locked
    .filter((i) => Number(i.stock_qty) < needed.get(i.id))
    .map((i) => i.name);
  if (short.length > 0) {
    const err = new Error("Out of stock: " + short.join(", "));
    err.code = "OUT_OF_STOCK";
    err.items = short;
    throw err;
  }

  // 6. Deduct, log, and collect ingredients that are now low.
  const lowStock = [];
  for (const ing of locked) {
    const need = needed.get(ing.id);
    const { rows } = await client.query(
      `UPDATE ingredients SET stock_qty = stock_qty - $1 WHERE id = $2
       RETURNING id, name, unit, stock_qty, low_stock_threshold`,
      [need, ing.id]
    );
    await client.query(
      `INSERT INTO stock_movements (ingredient_id, change_qty, reason, order_id)
       VALUES ($1, $2, 'order', $3)`,
      [ing.id, -need, orderId]
    );
    const updated = rows[0];
    if (Number(updated.stock_qty) <= Number(updated.low_stock_threshold)) {
      lowStock.push(updated);
    }
  }
  return { lowStock };
}

/**
 * Put back everything an order used (rejected / cancelled before cooking).
 * Call inside a transaction that already locked the order row.
 * Safe to call twice: the second call does nothing.
 */
export async function restoreStock(client, orderId) {
  const { rows: done } = await client.query(
    "SELECT 1 FROM stock_movements WHERE order_id = $1 AND reason = 'cancel' LIMIT 1",
    [orderId]
  );
  if (done.length > 0) return;

  const { rows: used } = await client.query(
    `SELECT ingredient_id, SUM(-change_qty) AS qty
     FROM stock_movements
     WHERE order_id = $1 AND reason = 'order'
     GROUP BY ingredient_id ORDER BY ingredient_id`,
    [orderId]
  );
  for (const m of used) {
    await client.query(
      "UPDATE ingredients SET stock_qty = stock_qty + $1 WHERE id = $2",
      [m.qty, m.ingredient_id]
    );
    await client.query(
      `INSERT INTO stock_movements (ingredient_id, change_qty, reason, order_id)
       VALUES ($1, $2, 'cancel', $3)`,
      [m.ingredient_id, m.qty, orderId]
    );
  }
}

/**
 * Food was already cooked and not sold: keep the stock as deducted
 * and relabel the movements as wastage (used for the loss report).
 */
export async function markWastage(client, orderId) {
  await client.query(
    "UPDATE stock_movements SET reason = 'wastage' WHERE order_id = $1 AND reason = 'order'",
    [orderId]
  );
}

// Call AFTER commit, with result.lowStock from deductStock.
export function notifyLowStock(list = []) {
  for (const ingredient of list) emitLowStock(ingredient);
}

// Menu items that cannot be made right now (some ingredient is too low).
export async function getUnavailableMenuItemIds(db = pool) {
  const { rows } = await db.query(
    `SELECT DISTINCT r.menu_item_id
     FROM recipe_items r
     JOIN ingredients i ON i.id = r.ingredient_id
     WHERE i.stock_qty < r.qty_required`
  );
  return rows.map((r) => r.menu_item_id);
}