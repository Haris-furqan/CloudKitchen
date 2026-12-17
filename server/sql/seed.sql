-- Sample ingredients. Staff account comes from: npm run seed:staff
-- Menu items come from Ahsan's seed; recipes are added after that.
INSERT INTO ingredients (name, unit, stock_qty, low_stock_threshold, cost_per_unit) VALUES
  ('Beef patty',    'pcs', 100,   20,   120),
  ('Chicken breast','g',   6000,  1000, 0.80),
  ('Burger bun',    'pcs', 100,   20,   40),
  ('Cheese slice',  'pcs', 100,   20,   30),
  ('Lettuce',       'g',   2000,  400,  0.30),
  ('Tomato',        'g',   2000,  400,  0.25),
  ('Potato',        'g',   10000, 2000, 0.15),
  ('Cooking oil',   'ml',  5000,  1000, 0.45);
