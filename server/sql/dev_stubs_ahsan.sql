-- DEV ONLY: stand-ins until Haris merges his ingredient, recipe and stock tables.
CREATE TABLE IF NOT EXISTS ingredients (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  unit VARCHAR(10) NOT NULL CHECK (unit IN ('g', 'pcs', 'ml')),
  stock_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
  low_stock_threshold NUMERIC(12,3) NOT NULL DEFAULT 0,
  cost_per_unit NUMERIC(12,4) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recipe_items (
  menu_item_id INT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  ingredient_id INT NOT NULL REFERENCES ingredients(id),
  qty_required NUMERIC(12,3) NOT NULL CHECK (qty_required > 0),
  PRIMARY KEY (menu_item_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ingredient_id INT NOT NULL REFERENCES ingredients(id),
  change_qty NUMERIC(12,3) NOT NULL,
  reason VARCHAR(20) NOT NULL CHECK (reason IN ('order', 'restock', 'cancel', 'wastage')),
  order_id INT REFERENCES orders(id),
  created_by INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
