/**
 * Shared helpers for the test scripts (claim-race-test.js, smoke-test.js).
 * Ashir's file. Safe to commit.
 *
 * Uses Haris's phone login and session endpoint.
 */


import 'dotenv/config';
import { Pool } from 'pg';

const API_URL = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;
const PASSWORD = 'password123'; // the dummy password from seed_ashir.sql

function openDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing. Copy .env.example to .env');
  const name = new URL(url).pathname.replace('/', '');
  if (!/(dev|test)/i.test(name)) {
    throw new Error(
      `Refusing to run: database "${name}" does not look like a dev/test database.\n` +
        'These scripts create and delete orders.'
    );
  }
  return new Pool({ connectionString: url });
}

async function http(method, path, { token, body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function login(phone) {
  const { status, data } = await http('POST', '/api/auth/login', { body: { phone, password: PASSWORD } });
  if (status !== 200 || !data || !data.token) {
    throw new Error(`Login failed for ${phone} (HTTP ${status}). Check the rider test fixtures.`);
  }
  const profile = await http('GET', '/api/auth/me', { token: data.token });
  if (profile.status !== 200 || !profile.data?.user?.id) {
    throw new Error(`Session lookup failed for ${phone} (HTTP ${profile.status})`);
  }
  return { token: data.token, id: profile.data.user.id };
}

async function userId(pool, phone) {
  const { rows } = await pool.query('SELECT id FROM users WHERE phone = $1', [phone]);
  if (!rows[0]) throw new Error(`User ${phone} not found. Check the rider test fixtures.`);
  return rows[0].id;
}

/**
 * Insert a fresh order straight into the database.
 *   status: 'ready' | 'delivered' ...
 *   itemCount: how many different menu items it contains
 * Returns { id, menuItemIds }.
 */
async function createOrder(pool, { status = 'ready', customerPhone = '03000000003', itemCount = 2, riderPhone } = {}) {
  const cust = await userId(pool, customerPhone);
  const rider = riderPhone ? await userId(pool, riderPhone) : null;
  const menu = (await pool.query('SELECT id, price FROM menu_items ORDER BY id LIMIT $1', [itemCount])).rows;
  if (menu.length < itemCount) throw new Error('Not enough menu items. Check the rider test fixtures.');
  const total = menu.reduce((s, m) => s + Number(m.price), 0);

  const o = await pool.query(
    `INSERT INTO orders (customer_id, rider_id, status, total, payment_status, delivery_address, delivery_lat, delivery_lng, delivered_at)
     VALUES ($1, $2, $3, $4, 'pending', 'TEST ORDER, Islamabad', 33.7, 73.05,
             CASE WHEN $3::varchar(20) = 'delivered' THEN now() ELSE NULL END)
     RETURNING id`,
    [cust, rider, status, total]
  );
  const id = o.rows[0].id;
  for (const m of menu) {
    await pool.query(
      'INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price) VALUES ($1, $2, 1, $3)',
      [id, m.id, m.price]
    );
  }
  return { id, menuItemIds: menu.map((m) => m.id) };
}

const deleteOrders = (pool, ids) =>
  ids.length ? pool.query('DELETE FROM orders WHERE id = ANY($1::int[])', [ids]) : Promise.resolve();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export { API_URL, PASSWORD, openDb, http, login, userId, createOrder, deleteOrders, sleep };
