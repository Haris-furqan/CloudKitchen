
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users(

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

-- ===== Ahsan: menu and orders =====
-- Ahsan: These tables are placed before recipe, stock and rider tables because those tables reference them.
DROP TABLE IF EXISTS order_status_history CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS menu_items CASCADE;

CREATE TABLE menu_items (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  is_available BOOLEAN NOT NULL DEFAULT true
);

CREATE UNIQUE INDEX menu_items_name_unique ON menu_items (LOWER(name));

CREATE TABLE orders (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id),
  rider_id INT REFERENCES users(id),
  status VARCHAR(20) NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed', 'accepted', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected')),
  total NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  payment_status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid')),
  delivery_address TEXT NOT NULL,
  delivery_lat DOUBLE PRECISION CHECK (delivery_lat BETWEEN -90 AND 90),
  delivery_lng DOUBLE PRECISION CHECK (delivery_lng BETWEEN -180 AND 180),
  cancelled_by INT REFERENCES users(id),
  cancel_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ
);

CREATE TABLE order_items (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INT NOT NULL REFERENCES menu_items(id),
  quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price > 0),
  UNIQUE (order_id, menu_item_id)
);

CREATE TABLE order_status_history (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  old_status VARCHAR(20),
  new_status VARCHAR(20) NOT NULL,
  changed_by INT REFERENCES users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX orders_status_idx ON orders (status);
CREATE INDEX orders_customer_created_idx ON orders (customer_id, created_at DESC);
CREATE INDEX orders_delivered_at_idx ON orders (delivered_at);
CREATE INDEX orders_status_rider_idx ON orders (status, rider_id);
CREATE INDEX order_status_history_order_idx ON order_status_history (order_id);
CREATE INDEX order_status_history_status_changed_idx ON order_status_history (new_status, changed_at);
CREATE UNIQUE INDEX one_active_order_per_rider ON orders (rider_id) WHERE status = 'out_for_delivery';
