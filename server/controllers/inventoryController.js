import pool from "../config/db.js";
import { emitLowStock } from "../socket/emmiters.js";

const UNITS = ["g", "pcs", "ml"];
const COLS = "id, name, unit, stock_qty, low_stock_threshold, cost_per_unit";

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const isNum = (v) =>
  (typeof v === "number" && Number.isFinite(v)) ||
  (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)));
const isNonNeg = (v) => isNum(v) && Number(v) >= 0;
const isPositive = (v) => isNum(v) && Number(v) > 0;

// ---------------- ingredients ----------------
export async function listIngredients(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT ${COLS}, (stock_qty <= low_stock_threshold) AS is_low
       FROM ingredients ORDER BY name`
    );
    res.status(200).send({ ingredients: rows });
  } catch (err) {
    next(err);
  }
}

export async function addIngredient(req, res, next) {
  const { name, unit, stock_qty = 0, low_stock_threshold = 0, cost_per_unit = 0 } = req.body;

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).send({ error: "Name is required" });
  }
  if (!UNITS.includes(unit)) {
    return res.status(400).send({ error: "Unit must be g, pcs or ml" });
  }
  if (![stock_qty, low_stock_threshold, cost_per_unit].every(isNonNeg)) {
    return res.status(400).send({ error: "Quantities and cost must be zero or more" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `INSERT INTO ingredients (name, unit, stock_qty, low_stock_threshold, cost_per_unit)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLS}`,
      [name.trim(), unit, Number(stock_qty), Number(low_stock_threshold), Number(cost_per_unit)]
    );
    const ingredient = rows[0];
    if (Number(stock_qty) > 0) {
      await client.query(
        `INSERT INTO stock_movements (ingredient_id, change_qty, reason, created_by)
         VALUES ($1, $2, 'restock', $3)`,
        [ingredient.id, Number(stock_qty), req.user.id]
      );
    }
    await client.query("COMMIT");
    res.status(201).send({ ingredient });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23505") {
      return res.status(409).send({ error: "An ingredient with this name already exists" });
    }
    if (err.code === "23514") return res.status(400).send({ error: "Invalid data" });
    next(err);
  } finally {
    client.release();
  }
}

// Edits details only. Stock quantity changes ONLY through restock / wastage / orders.
export async function updateIngredient(req, res, next) {
  const id = toId(req.params.id);
  if (!id) return res.status(400).send({ error: "Invalid id" });

  const { name, unit, low_stock_threshold, cost_per_unit } = req.body;
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return res.status(400).send({ error: "Name cannot be empty" });
  }
  if (unit !== undefined && !UNITS.includes(unit)) {
    return res.status(400).send({ error: "Unit must be g, pcs or ml" });
  }
  for (const v of [low_stock_threshold, cost_per_unit]) {
    if (v !== undefined && !isNonNeg(v)) {
      return res.status(400).send({ error: "Threshold and cost must be zero or more" });
    }
  }

  try {
    const { rows } = await pool.query(
      `UPDATE ingredients SET
         name = COALESCE($1, name),
         unit = COALESCE($2, unit),
         low_stock_threshold = COALESCE($3, low_stock_threshold),
         cost_per_unit = COALESCE($4, cost_per_unit)
       WHERE id = $5 RETURNING ${COLS}`,
      [
        name === undefined ? null : name.trim(),
        unit ?? null,
        low_stock_threshold === undefined ? null : Number(low_stock_threshold),
        cost_per_unit === undefined ? null : Number(cost_per_unit),
        id,
      ]
    );
    if (rows.length === 0) return res.status(404).send({ error: "Ingredient not found" });
    res.status(200).send({ ingredient: rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).send({ error: "An ingredient with this name already exists" });
    }
    if (err.code === "23514") return res.status(400).send({ error: "Invalid data" });
    next(err);
  }
}

export async function restockIngredient(req, res, next) {
  const id = toId(req.params.id);
  const { qty } = req.body;
  if (!id) return res.status(400).send({ error: "Invalid id" });
  if (!isPositive(qty)) return res.status(400).send({ error: "Quantity must be more than 0" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE ingredients SET stock_qty = stock_qty + $1 WHERE id = $2 RETURNING ${COLS}`,
      [Number(qty), id]
    );
    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).send({ error: "Ingredient not found" });
    }
    await client.query(
      `INSERT INTO stock_movements (ingredient_id, change_qty, reason, created_by)
       VALUES ($1, $2, 'restock', $3)`,
      [id, Number(qty), req.user.id]
    );
    await client.query("COMMIT");
    res.status(200).send({ ingredient: rows[0] });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

// Staff logs spoiled / thrown-away stock.
export async function logWastage(req, res, next) {
  const id = toId(req.params.id);
  const { qty } = req.body;
  if (!id) return res.status(400).send({ error: "Invalid id" });
  if (!isPositive(qty)) return res.status(400).send({ error: "Quantity must be more than 0" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE ingredients SET stock_qty = stock_qty - $1
       WHERE id = $2 AND stock_qty >= $1 RETURNING ${COLS}`,
      [Number(qty), id]
    );
    if (rows.length === 0) {
      await client.query("ROLLBACK");
      const exists = await pool.query("SELECT 1 FROM ingredients WHERE id = $1", [id]);
      return exists.rowCount === 0
        ? res.status(404).send({ error: "Ingredient not found" })
        : res.status(409).send({ error: "Not enough stock to remove" });
    }
    await client.query(
      `INSERT INTO stock_movements (ingredient_id, change_qty, reason, created_by)
       VALUES ($1, $2, 'wastage', $3)`,
      [id, -Number(qty), req.user.id]
    );
    await client.query("COMMIT");

    const ingredient = rows[0];
    if (Number(ingredient.stock_qty) <= Number(ingredient.low_stock_threshold)) {
      emitLowStock(ingredient);
    }
    res.status(200).send({ ingredient });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

// ---------------- stock log ----------------
export async function listStockMovements(req, res, next) {
  const ingredientId = req.query.ingredientId ? toId(req.query.ingredientId) : null;
  const reason = req.query.reason || null;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

  if (req.query.ingredientId && !ingredientId) {
    return res.status(400).send({ error: "Invalid ingredientId" });
  }
  if (reason && !["order", "restock", "cancel", "wastage"].includes(reason)) {
    return res.status(400).send({ error: "Invalid reason" });
  }

  try {
    const { rows } = await pool.query(
      `SELECT m.id, m.ingredient_id, i.name AS ingredient_name, i.unit,
              m.change_qty, m.reason, m.order_id, m.created_at
       FROM stock_movements m
       JOIN ingredients i ON i.id = m.ingredient_id
       WHERE ($1::int IS NULL OR m.ingredient_id = $1)
         AND ($2::text IS NULL OR m.reason = $2)
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT $3`,
      [ingredientId, reason, limit]
    );
    res.status(200).send({ movements: rows });
  } catch (err) {
    next(err);
  }
}

// ---------------- recipes ----------------
async function readRecipe(db, menuItemId) {
  const { rows } = await db.query(
    `SELECT r.ingredient_id, i.name, i.unit, r.qty_required
     FROM recipe_items r JOIN ingredients i ON i.id = r.ingredient_id
     WHERE r.menu_item_id = $1 ORDER BY i.name`,
    [menuItemId]
  );
  return rows;
}

export async function getRecipe(req, res, next) {
  const menuItemId = toId(req.params.menuItemId);
  if (!menuItemId) return res.status(400).send({ error: "Invalid menu item id" });
  try {
    const item = await pool.query("SELECT id, name FROM menu_items WHERE id = $1", [menuItemId]);
    if (item.rowCount === 0) return res.status(404).send({ error: "Menu item not found" });
    res.status(200).send({ menu_item: item.rows[0], items: await readRecipe(pool, menuItemId) });
  } catch (err) {
    next(err);
  }
}

// Replaces the whole recipe. Send { items: [] } to clear it.
export async function putRecipe(req, res, next) {
  const menuItemId = toId(req.params.menuItemId);
  const { items } = req.body;
  if (!menuItemId) return res.status(400).send({ error: "Invalid menu item id" });
  if (!Array.isArray(items)) return res.status(400).send({ error: "items must be a list" });

  const seen = new Set();
  for (const it of items) {
    const ingredientId = toId(it?.ingredient_id);
    if (!ingredientId || !isPositive(it?.qty_required)) {
      return res.status(400).send({ error: "Each item needs ingredient_id and qty_required above 0" });
    }
    if (seen.has(ingredientId)) {
      return res.status(400).send({ error: "An ingredient appears twice in the recipe" });
    }
    seen.add(ingredientId);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const item = await client.query("SELECT id FROM menu_items WHERE id = $1", [menuItemId]);
    if (item.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).send({ error: "Menu item not found" });
    }
    await client.query("DELETE FROM recipe_items WHERE menu_item_id = $1", [menuItemId]);
    for (const it of items) {
      await client.query(
        `INSERT INTO recipe_items (menu_item_id, ingredient_id, qty_required)
         VALUES ($1, $2, $3)`,
        [menuItemId, Number(it.ingredient_id), Number(it.qty_required)]
      );
    }
    await client.query("COMMIT");
    res.status(200).send({ items: await readRecipe(pool, menuItemId) });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23503") return res.status(400).send({ error: "Unknown ingredient in recipe" });
    next(err);
  } finally {
    client.release();
  }
}