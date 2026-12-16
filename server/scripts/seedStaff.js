
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
const dir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(dir, "../.env") }); 

import bcrypt from "bcrypt";
import pool from "../config/db.js";
import { cleanPhone, isValidPhone } from "../helpers/cleanPhone.js";

const { SEED_STAFF_NAME, SEED_STAFF_PHONE, SEED_STAFF_PASSWORD } = process.env;
const phone = cleanPhone(SEED_STAFF_PHONE);



if (!SEED_STAFF_NAME || !SEED_STAFF_PASSWORD || !isValidPhone(phone)) {
  console.error("Set SEED_STAFF_NAME, SEED_STAFF_PHONE and SEED_STAFF_PASSWORD in .env");
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(SEED_STAFF_PASSWORD, 10);
  const result = await pool.query(
    `INSERT INTO users (name, phone, password_hash, role)
     VALUES ($1, $2, $3, 'staff')
     ON CONFLICT (phone) DO NOTHING
     RETURNING id`,
    [SEED_STAFF_NAME, phone, hash]
  );
  
  console.log(result.rowCount ? "Staff account created" : "Staff account already exists");
} finally {
  await pool.end();
}