 const hash = await bcrypt.hash(SEED_STAFF_PASSWORD, 10);
  const result = await pool.query(
    `INSERT INTO users (name, phone, password_hash, role)
     VALUES ($1, $2, $3, 'staff')
     ON CONFLICT (phone) DO NOTHING
     RETURNING id`,
    [SEED_STAFF_NAME, phone, hash]
  );