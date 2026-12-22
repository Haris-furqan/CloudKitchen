
-- DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE IF NOT EXISTS users(

id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
name VARCHAR(255) NOT NULL,
phone VARCHAR(11) UNIQUE NOT NULL,
password_hash VARCHAR(255) NOT NULL,
role VARCHAR(50) NOT NULL,
is_online BOOLEAN NOT NULL DEFAULT false,
created_at TIMESTAMP DEFAULT NOW() NOT NULL,
CHECK (role in ('customer','rider','staff')),
CHECK (phone ~ '^03[0-9]{9}$')
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_online BOOLEAN NOT NULL DEFAULT false;

DROP TABLE IF EXISTS ratings, rider_locations, order_status_history,
  stock_movements, order_items, orders, recipe_items, menu_items,
  ingredients CASCADE;
CREATE TABLE ingredients (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  unit VARCHAR(10) NOT NULL CHECK (unit IN ('g', 'pcs', 'ml')),
  stock_qty NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  cost_per_unit NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0)
);

-- ---------- menu ----------
CREATE TABLE menu_items (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(50) NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  is_available BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE recipe_items (
  menu_item_id INT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  ingredient_id INT NOT NULL REFERENCES ingredients(id),
  qty_required NUMERIC(12,2) NOT NULL CHECK (qty_required > 0),
  PRIMARY KEY (menu_item_id, ingredient_id)
);

-- ---------- orders ----------
CREATE TABLE orders (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id),
  rider_id INT REFERENCES users(id),
  status VARCHAR(20) NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed','accepted','ready','out_for_delivery',
                      'delivered','completed','rejected','cancelled')),
  total NUMERIC(10,2) NOT NULL CHECK (total >= 0),
  payment_status VARCHAR(10) NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid')),
  delivery_address TEXT NOT NULL,
  delivery_lat NUMERIC(9,6),
  delivery_lng NUMERIC(9,6),
  cancelled_by VARCHAR(20),
  cancel_reason TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMP
);

CREATE TABLE order_items (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INT NOT NULL REFERENCES menu_items(id),
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0)
);

CREATE TABLE order_status_history (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  old_status VARCHAR(20),
  new_status VARCHAR(20) NOT NULL,
  changed_by INT REFERENCES users(id),
  changed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- stock log (audit trail) ----------
CREATE TABLE stock_movements (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ingredient_id INT NOT NULL REFERENCES ingredients(id),
  change_qty NUMERIC(12,2) NOT NULL,
  reason VARCHAR(20) NOT NULL
    CHECK (reason IN ('order', 'restock', 'cancel', 'wastage')),
  order_id INT REFERENCES orders(id),
  created_by INT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- delivery ----------
CREATE TABLE rider_locations (
  rider_id INT PRIMARY KEY REFERENCES users(id),
  lat NUMERIC(9,6) NOT NULL,
  lng NUMERIC(9,6) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE ratings (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INT NOT NULL REFERENCES menu_items(id),
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, menu_item_id)
);

-- ---------- indexes for the live screens and reports ----------
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_rider ON orders(rider_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_stock_mov_ingredient ON stock_movements(ingredient_id);
CREATE INDEX idx_stock_mov_order ON stock_movements(order_id);