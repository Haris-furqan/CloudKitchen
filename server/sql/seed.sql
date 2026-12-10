-- ===== Ahsan: menu seed =====
-- Idempotent inserts keep teammate seeds from creating duplicate menu items.
INSERT INTO menu_items (name, category, price) SELECT 'Chicken Karahi', 'Mains', 1850 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Chicken Karahi'));
INSERT INTO menu_items (name, category, price) SELECT 'Garlic Naan', 'Sides', 60 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Garlic Naan'));
INSERT INTO menu_items (name, category, price) SELECT 'Zinger Burger', 'Burgers', 650 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Zinger Burger'));
INSERT INTO menu_items (name, category, price) SELECT 'Fries', 'Sides', 250 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Fries'));
INSERT INTO menu_items (name, category, price) SELECT 'Chicken Biryani', 'Mains', 450 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Chicken Biryani'));
INSERT INTO menu_items (name, category, price) SELECT 'Seekh Kabab Roll', 'Rolls', 400 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Seekh Kabab Roll'));
INSERT INTO menu_items (name, category, price) SELECT 'Mint Margarita', 'Drinks', 220 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Mint Margarita'));
INSERT INTO menu_items (name, category, price) SELECT 'Margherita Pizza', 'Pizza', 900 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Margherita Pizza'));
INSERT INTO menu_items (name, category, price) SELECT 'Chicken Fajita Pizza', 'Pizza', 1350 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Chicken Fajita Pizza'));
INSERT INTO menu_items (name, category, price) SELECT 'Crispy Chicken Wrap', 'Wraps', 500 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Crispy Chicken Wrap'));
INSERT INTO menu_items (name, category, price) SELECT 'Loaded Fries', 'Sides', 450 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Loaded Fries'));
INSERT INTO menu_items (name, category, price) SELECT 'Soft Drink', 'Drinks', 150 WHERE NOT EXISTS (SELECT 1 FROM menu_items WHERE LOWER(name) = LOWER('Soft Drink'));
