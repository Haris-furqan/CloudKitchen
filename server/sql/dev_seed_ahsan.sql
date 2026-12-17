-- DEV ONLY: demo accounts used by Ahsan's UI and automated checks.
-- Password for every account: password123
INSERT INTO users (name, phone, password_hash, role) VALUES
  ('Rider One', '03000000001', '$2a$10$9Ewlvkw7/ppKkhZZ0pZiT.H.NaPCbVgJGpR0OFrsDV.z3bmett/5K', 'rider'),
  ('Rider Two', '03000000002', '$2a$10$9Ewlvkw7/ppKkhZZ0pZiT.H.NaPCbVgJGpR0OFrsDV.z3bmett/5K', 'rider'),
  ('Customer One', '03000000003', '$2a$10$9Ewlvkw7/ppKkhZZ0pZiT.H.NaPCbVgJGpR0OFrsDV.z3bmett/5K', 'customer'),
  ('Customer Two', '03000000004', '$2a$10$9Ewlvkw7/ppKkhZZ0pZiT.H.NaPCbVgJGpR0OFrsDV.z3bmett/5K', 'customer'),
  ('Kitchen Staff', '03000000005', '$2a$10$9Ewlvkw7/ppKkhZZ0pZiT.H.NaPCbVgJGpR0OFrsDV.z3bmett/5K', 'staff')
ON CONFLICT (phone) DO NOTHING;
