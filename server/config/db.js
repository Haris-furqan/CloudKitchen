import {Pool} from 'pg';
import dotenv from 'dotenv'
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });


pool.connect()
    .then(() => console.log("PostgreSQL connected successfully!"))
    .catch((err) => console.error("Database connection error:", err));

export default pool;