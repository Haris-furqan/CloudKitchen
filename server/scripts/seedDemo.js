// Fills the database with realistic demo data: accounts, menu, recipes, stock,
// 30 days of orders, ratings and a few live orders.
//
//   npm run seed:demo              only runs when there is no menu, order or ingredient yet
//   npm run seed:demo -- --reset   DELETES menu, stock and orders, then seeds again
//
// Needs DEMO_PASSWORD (8+ characters) in the environment or .env.
import "dotenv/config";
import bcrypt from "bcrypt";
import pool from "../config/db.js";

const reset = process.argv.includes("--reset");
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 8) {
  console.error("Set DEMO_PASSWORD (at least 8 characters) first");
  process.exit(1);
}

const USERS = [
  ["Kitchen Staff", "03000000005", "staff"],
  ["Sana Kitchen Manager", "03000000006", "staff"],
  ["Rider One", "03000000001", "rider"],
  ["Rider Two", "03000000002", "rider"],
  ["Customer One", "03000000003", "customer"],
  ["Customer Two", "03000000004", "customer"],
  ["Ayesha Demo", "03000000007", "customer"],
  ["Bilal Demo", "03000000008", "customer"],
  ["Hira Demo", "03000000009", "customer"],
  ["Usman Demo", "03000000010", "customer"],
];

// name, unit, stock left at the end, low-stock threshold, cost per unit (Rs.)
const INGREDIENTS = [
  ["Beef patty", "pcs", 85, 20, 120], ["Chicken breast", "g", 9000, 1500, 0.8],
  ["Burger bun", "pcs", 110, 25, 40], ["Cheese slice", "pcs", 14, 20, 30],
  ["Lettuce", "g", 2400, 400, 0.3], ["Tomato", "g", 350, 500, 0.25],
  ["Onion", "g", 5200, 800, 0.15], ["Potato", "g", 14000, 2500, 0.15],
  ["Cooking oil", "ml", 7500, 1500, 0.45], ["Pizza dough", "pcs", 38, 10, 70],
  ["Mozzarella", "g", 4200, 800, 1.6], ["Pizza sauce", "ml", 3500, 600, 0.4],
  ["Basmati rice", "g", 16000, 3000, 0.35], ["Yogurt", "g", 3800, 700, 0.25],
  ["Biryani masala", "g", 900, 150, 1.5], ["Paratha", "pcs", 60, 15, 35],
  ["Soft drink can", "pcs", 96, 24, 75], ["Fresh lime", "pcs", 70, 20, 12],
  ["Milk", "ml", 6000, 1000, 0.22], ["Chocolate", "g", 0, 300, 1.8],
];

// name, category, price, on the menu, popularity, recipe
const MENU = [
  ["Classic Beef Burger", "Burgers", 650, true, 9, { "Beef patty": 1, "Burger bun": 1, Lettuce: 20, Tomato: 30, Onion: 15 }],
  ["Double Cheese Burger", "Burgers", 950, true, 7, { "Beef patty": 2, "Burger bun": 1, "Cheese slice": 2, Lettuce: 20, Onion: 15 }],
  ["Crispy Zinger Burger", "Burgers", 620, true, 10, { "Chicken breast": 150, "Burger bun": 1, Lettuce: 25, "Cooking oil": 40 }],
  ["Chicken Tikka Pizza", "Pizza", 1450, true, 6, { "Pizza dough": 1, Mozzarella: 120, "Pizza sauce": 80, "Chicken breast": 150, Onion: 40 }],
  ["Margherita Pizza", "Pizza", 1200, true, 3, { "Pizza dough": 1, Mozzarella: 150, "Pizza sauce": 100, Tomato: 50 }],
  ["Chicken Biryani", "Rice", 450, true, 10, { "Basmati rice": 180, "Chicken breast": 150, Yogurt: 40, "Biryani masala": 10, Onion: 40 }],
  ["Beef Biryani", "Rice", 580, false, 0, { "Basmati rice": 180, Yogurt: 40, "Biryani masala": 10, Onion: 40 }],
  ["Chicken Karahi (Half)", "Main Course", 1250, true, 4, { "Chicken breast": 500, Tomato: 200, "Cooking oil": 80, Yogurt: 50 }],
  ["Chicken Paratha Roll", "Rolls", 380, true, 8, { Paratha: 1, "Chicken breast": 100, Onion: 20, Yogurt: 20 }],
  ["Grilled Chicken Wings", "BBQ", 720, true, 4, { "Chicken breast": 300, "Cooking oil": 20, Yogurt: 30 }],
  ["Masala Fries", "Sides", 280, true, 9, { Potato: 250, "Cooking oil": 40 }],
  ["Garden Salad", "Sides", 250, true, 2, { Lettuce: 80, Tomato: 60, Onion: 30 }],
  ["Soft Drink", "Drinks", 120, true, 10, { "Soft drink can": 1 }],
  ["Mint Margarita", "Drinks", 220, true, 6, { "Fresh lime": 2 }],
  ["Chocolate Shake", "Drinks", 390, true, 2, { Milk: 250, Chocolate: 40 }],
];

const PLACES = [
  ["House 12, Street 34, F-10/2, Islamabad", 33.6938, 73.0111],
  ["Flat 5, Al-Safa Heights, F-11/1, Islamabad", 33.6841, 72.9886],
  ["House 221, Street 7, G-9/3, Islamabad", 33.6889, 73.0321],
  ["Office 8, Blue Area, Islamabad", 33.7104, 73.0567],
  ["House 45, Street 60, I-8/3, Islamabad", 33.6673, 73.0752],
  ["Hostel Block B, Park Road, Islamabad", 33.6518, 73.1566],
];
const COMMENTS = ["Fresh and hot, loved it!", "Great taste, quick delivery.", "Good portion size.", "Perfectly spiced.", "Tasty, but arrived a little late.", "Will order again.", null, null];

// Fixed-seed random numbers, so every run gives the same data.
let state = 20261222;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (list) => list[int(0, list.length - 1)];
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const now = Date.now();

// ---------- plan every order in memory first ----------
const sellable = MENU.filter((m) => m[3] && m[0] !== "Chocolate Shake");
const weighted = sellable.flatMap((m) => Array(m[4]).fill(m));

function basket() {
  const lines = new Map();
  for (let i = int(1, 3); i > 0; i -= 1) lines.set(pick(weighted)[0], int(1, 2));
  if (rand() < 0.6) lines.set("Soft Drink", int(1, 3));
  return [...lines];
}

const customers = USERS.filter((u) => u[2] === "customer").map((u) => u[1]);
const plans = [];
for (let day = 30; day >= 1; day -= 1) {
  const midnight = new Date(now - day * DAY).setHours(0, 0, 0, 0);
  for (let n = int(3, 7); n > 0; n -= 1) {
    const at = midnight + int(12 * 60, 21 * 60) * MIN;
    const roll = rand();
    const status = roll < 0.55 ? "completed" : roll < 0.9 ? "delivered" : roll < 0.96 ? "cancelled" : "rejected";
    plans.push({ at, status });
  }
}
// today, always in the past whatever the time is now
for (const [ago, status] of [[300, "completed"], [260, "completed"], [215, "delivered"], [170, "completed"], [120, "delivered"], [95, "delivered"]]) {
  plans.push({ at: now - ago * MIN, status });
}
// live orders, so every portal has something to act on
plans.push(
  { at: now - 38 * MIN, status: "out_for_delivery", customer: "03000000003", rider: "03000000002" },
  { at: now - 30 * MIN, status: "ready", customer: "03000000007" },
  { at: now - 24 * MIN, status: "ready", customer: "03000000008" },
  { at: now - 14 * MIN, status: "accepted", customer: "03000000004" },
  { at: now - 5 * MIN, status: "placed", customer: "03000000009" },
  { at: now - 2 * MIN, status: "placed", customer: "03000000003" },
);
plans.sort((a, b) => a.at - b.at);
for (const p of plans) {
  p.customer ??= pick(customers);
  p.lines = basket();
}

const client = await pool.connect();
try {
  await client.query("BEGIN");
  const { rows: [existing] } = await client.query(
    `SELECT (SELECT COUNT(*) FROM orders) + (SELECT COUNT(*) FROM menu_items) + (SELECT COUNT(*) FROM ingredients) AS n`
  );
  if (Number(existing.n) > 0 && !reset) {
    console.log("Data already exists, nothing changed. Use --reset to replace it.");
    await client.query("ROLLBACK");
    process.exit(0);
  }
  await client.query(
    `TRUNCATE ratings, rider_locations, order_status_history, stock_movements,
              order_items, orders, recipe_items, menu_items, ingredients RESTART IDENTITY`
  );

  const hash = await bcrypt.hash(password, 10);
  const userId = {};
  for (const [name, phone, role] of USERS) {
    const { rows } = await client.query(
      `INSERT INTO users (name, phone, password_hash, role, is_online) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (phone) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_online = EXCLUDED.is_online
       RETURNING id`,
      [name, phone, hash, role, role === "rider"]
    );
    userId[phone] = rows[0].id;
  }
  const staff = userId["03000000005"];
  const riders = [userId["03000000001"], userId["03000000002"]];

  const ingredientId = {};
  for (const [name, unit, , low, cost] of INGREDIENTS) {
    const { rows } = await client.query(
      "INSERT INTO ingredients (name, unit, stock_qty, low_stock_threshold, cost_per_unit) VALUES ($1, $2, 0, $3, $4) RETURNING id",
      [name, unit, low, cost]
    );
    ingredientId[name] = rows[0].id;
  }
  const item = {};
  for (const [name, category, price, available, , recipe] of MENU) {
    const { rows } = await client.query(
      "INSERT INTO menu_items (name, category, price, is_available) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, category, price, available]
    );
    item[name] = { id: rows[0].id, price, recipe };
    for (const [ing, qty] of Object.entries(recipe)) {
      await client.query("INSERT INTO recipe_items (menu_item_id, ingredient_id, qty_required) VALUES ($1, $2, $3)", [rows[0].id, ingredientId[ing], qty]);
    }
  }

  // Stock movements are collected first, then written in time order.
  const moves = [];
  for (const p of plans) {
    const delivered = p.status === "delivered" || p.status === "completed";
    const onRoad = p.status === "out_for_delivery";
    const rider = p.rider ? userId[p.rider] : delivered ? pick(riders) : null;
    const customer = userId[p.customer];
    const total = p.lines.reduce((sum, [name, qty]) => sum + item[name].price * qty, 0);
    const [address, lat, lng] = pick(PLACES);
    const acceptedAt = p.at + int(1, 4) * MIN;
    const readyAt = acceptedAt + int(8, 14) * MIN;
    const claimedAt = readyAt + int(2, 5) * MIN;
    const deliveredAt = claimedAt + int(12, 25) * MIN;
    const reason = p.status === "cancelled" ? "Changed my mind" : p.status === "rejected" ? "Kitchen is too busy right now" : null;
    const closer = p.status === "cancelled" ? customer : p.status === "rejected" ? staff : null;
    // Old bills are settled; a few recent ones stay pending for the revenue page.
    const paid = p.status === "completed" || (p.status === "delivered" && (now - p.at > 7 * DAY || rand() < 0.5));

    const { rows } = await client.query(
      `INSERT INTO orders (customer_id, rider_id, status, total, payment_status, delivery_address, delivery_lat, delivery_lng,
                           cancelled_by, cancel_reason, created_at, delivered_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::timestamptz,$12::timestamptz) RETURNING id`,
      [customer, rider, p.status, total, paid ? "paid" : "pending", address, lat, lng, closer, reason, new Date(p.at), delivered ? new Date(deliveredAt) : null]
    );
    const orderId = rows[0].id;

    for (const [name, qty] of p.lines) {
      await client.query("INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price) VALUES ($1,$2,$3,$4)", [orderId, item[name].id, qty, item[name].price]);
    }

    const steps = [["placed", p.at, customer]];
    if (p.status === "cancelled" || p.status === "rejected") steps.push([p.status, acceptedAt, closer]);
    else {
      if (p.status !== "placed") steps.push(["accepted", acceptedAt, staff]);
      if (p.status === "ready" || onRoad || delivered) steps.push(["ready", readyAt, staff]);
      if (onRoad || delivered) steps.push(["out_for_delivery", claimedAt, rider]);
      if (delivered) steps.push(["delivered", deliveredAt, rider]);
      if (p.status === "completed") steps.push(["completed", deliveredAt + 10 * MIN, customer]);
    }
    let previous = null;
    for (const [status, at, by] of steps) {
      await client.query("INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, changed_at) VALUES ($1,$2,$3,$4,$5::timestamptz)", [orderId, previous, status, by, new Date(at)]);
      previous = status;
    }

    const used = {};
    for (const [name, qty] of p.lines) {
      for (const [ing, need] of Object.entries(item[name].recipe)) used[ing] = (used[ing] || 0) + need * qty;
    }
    for (const [ing, qty] of Object.entries(used)) {
      moves.push({ ing, qty: -qty, reason: "order", orderId, at: p.at });
      if (closer) moves.push({ ing, qty, reason: "cancel", orderId, at: acceptedAt });
    }

    if (p.status === "completed" && rand() < 0.7) {
      for (const [name] of p.lines) {
        await client.query("INSERT INTO ratings (order_id, menu_item_id, rating, comment, created_at) VALUES ($1,$2,$3,$4,$5::timestamptz)", [orderId, item[name].id, pick([5, 5, 5, 4, 4, 4, 3]), pick(COMMENTS), new Date(deliveredAt + 15 * MIN)]);
      }
    }
  }

  for (const [ing, qty, daysAgo] of [["Tomato", 600, 20], ["Lettuce", 450, 13], ["Milk", 1000, 9], ["Burger bun", 8, 5], ["Yogurt", 500, 3], ["Tomato", 300, 1]]) {
    moves.push({ ing, qty: -qty, reason: "wastage", by: staff, at: now - daysAgo * DAY });
  }
  // Two deliveries per ingredient, sized so stock never goes negative and ends at the listed amount.
  for (const [name, , finalStock] of INGREDIENTS) {
    const used = -moves.filter((m) => m.ing === name).reduce((sum, m) => sum + m.qty, 0);
    const outBefore = -moves.filter((m) => m.ing === name && m.qty < 0 && m.at < now - 15 * DAY).reduce((sum, m) => sum + m.qty, 0);
    const wanted = used + finalStock;
    const opening = Math.min(wanted, outBefore + Math.ceil(finalStock / 2));
    if (opening > 0) moves.push({ ing: name, qty: opening, reason: "restock", by: staff, at: now - 32 * DAY });
    if (wanted > opening) moves.push({ ing: name, qty: wanted - opening, reason: "restock", by: staff, at: now - 15 * DAY });
  }
  moves.sort((a, b) => a.at - b.at);
  const level = {};
  for (const m of moves) {
    level[m.ing] = (level[m.ing] || 0) + m.qty;
    if (level[m.ing] < 0) throw new Error(`Seed plan makes ${m.ing} negative`);
    await client.query("INSERT INTO stock_movements (ingredient_id, change_qty, reason, order_id, created_by, created_at) VALUES ($1,$2,$3,$4,$5,$6::timestamptz)", [ingredientId[m.ing], m.qty, m.reason, m.orderId ?? null, m.by ?? null, new Date(m.at)]);
  }
  await client.query("UPDATE ingredients i SET stock_qty = COALESCE((SELECT SUM(change_qty) FROM stock_movements WHERE ingredient_id = i.id), 0)");
  await client.query("INSERT INTO rider_locations (rider_id, lat, lng) VALUES ($1, 33.6995, 73.0363)", [riders[1]]);

  await client.query("COMMIT");
  console.log(`Demo data ready: ${USERS.length} accounts, ${MENU.length} menu items, ${plans.length} orders.`);
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(error);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
