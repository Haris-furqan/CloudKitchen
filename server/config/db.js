import {Pool} from 'pg';
import dotenv from 'dotenv'
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// Without a listener, a database restart would crash the server.
pool.on("error", (err) => console.error("Idle database client error:", err.message));


pool.connect()
    .then((client) => { client.release(); console.log("PostgreSQL connected successfully!"); })
    .catch((err) => console.error("Database connection error:", err));

export default pool;