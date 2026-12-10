import pool from '../config/db.js';
import { getUnavailableMenuItemIds } from '../services/teamDeps.js';
import { httpError } from '../utils/httpError.js';

function menuItem(row, unavailable) {
  return { ...row, price: Number(row.price), in_stock: !unavailable.has(Number(row.id)) };
}

export async function listMenu(req, res) {
  const showAll = req.user.role === 'staff' && req.query.all === 'true';
  const sql = showAll
    ? `SELECT id, name, category, price, is_available FROM menu_items ORDER BY category, name`
    : `SELECT id, name, category, price, is_available FROM menu_items WHERE is_available = true ORDER BY category, name`;
  const result = await pool.query(sql);
  const unavailable = new Set((await getUnavailableMenuItemIds()).map(Number));
  res.json(result.rows.map((row) => menuItem(row, unavailable)));
}

export async function createMenuItem(req, res) {
  const { name, category, price, is_available = true } = req.body ?? {};
  try {
    const result = await pool.query(
      `INSERT INTO menu_items (name, category, price, is_available)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, category, price, is_available`,
      [name.trim(), category.trim(), price, is_available]
    );
    res.status(201).json(menuItem(result.rows[0], new Set()));
  } catch (error) {
    if (error.code === '23505') throw httpError(409, 'A menu item with this name already exists');
    throw error;
  }
}

export async function updateMenuItem(req, res) {
  const { name, category, price } = req.body ?? {};
  try {
    const result = await pool.query(
      `UPDATE menu_items SET name = $1, category = $2, price = $3
       WHERE id = $4 RETURNING id, name, category, price, is_available`,
      [name.trim(), category.trim(), price, req.params.id]
    );
    if (!result.rowCount) throw httpError(404, 'Menu item not found');
    res.json(menuItem(result.rows[0], new Set()));
  } catch (error) {
    if (error.code === '23505') throw httpError(409, 'A menu item with this name already exists');
    throw error;
  }
}

export async function setAvailability(req, res) {
  const result = await pool.query(
    `UPDATE menu_items SET is_available = $1 WHERE id = $2
     RETURNING id, name, category, price, is_available`,
    [req.body.is_available, req.params.id]
  );
  if (!result.rowCount) throw httpError(404, 'Menu item not found');
  res.json(menuItem(result.rows[0], new Set()));
}
