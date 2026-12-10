import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pool from '../config/db.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const databaseName = new URL(databaseUrl).pathname.slice(1).toLowerCase();
if (!databaseName.includes('dev') && !databaseName.includes('test')) {
  throw new Error(`Refusing to reset database "${databaseName}". Its name must contain dev or test.`);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlDir = path.resolve(here, '../sql');
const runFile = async (name) => pool.query(await readFile(path.join(sqlDir, name), 'utf8'));

try {
  await runFile('schema.sql');
  const missing = await pool.query(`SELECT to_regclass('public.ingredients') AS ingredients, to_regclass('public.stock_movements') AS stock_movements`);
  if (!missing.rows[0].ingredients || !missing.rows[0].stock_movements) await runFile('dev_stubs_ahsan.sql');
  await runFile('seed.sql');
  await runFile('dev_seed_ahsan.sql');
  console.log(`CloudKitchen development data loaded into ${databaseName}.`);
  // Haris's current db module opens a startup connection without releasing it,
  // so pool.end() cannot finish. Exit after every awaited query has completed.
  process.exit(0);
} catch (error) {
  console.error(error);
  process.exit(1);
}
