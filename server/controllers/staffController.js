import bcrypt from "bcrypt";
import pool from "../config/db.js";
import { cleanPhone, isValidPhone } from "../helpers/cleanPhone.js";

export async function addStaff(req, res, next) {
  const { name, password } = req.body;
  const phone = cleanPhone(req.body.phone);

  if (!name || !password) {
    return res.status(400).send({ error: "Incomplete data" });
  }
  if (!isValidPhone(phone)) {
    return res.status(400).send({ error: "Enter a valid phone number like 03001234567" });
  }
  if (password.length < 6) {
    return res.status(400).send({ error: "Password must be at least 6 characters" });
  }

  try {
    const password_hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, phone, password_hash, role)
       VALUES ($1, $2, $3, 'staff')
       RETURNING id, name, phone, role`,
      [name.trim(), phone, password_hash]
    );
    return res.status(201).send({ staff: result.rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).send({ error: "A user with this phone number already exists" });
    }
    if (err.code === "23514") {
      return res.status(400).send({ error: "Invalid data" });
    }
    next(err);
  }
}

export async function listStaff(req, res, next) {
  try {
    const result = await pool.query(
      "SELECT id, name, phone, created_at FROM users WHERE role = 'staff' ORDER BY id"
    );
    return res.status(200).send({ staff: result.rows });
  } catch (err) {
    next(err);
  }
}