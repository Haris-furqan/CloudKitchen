import express from 'express'
import userRouter from './routes/users.js';
import dotenv from 'dotenv';
import cors from 'cors'
import staffRouter from './routes/staff.js';
import { requireRole, verifyToken } from './middleware/auth.js';
dotenv.config();
const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json())

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use('/api/auth',userRouter)
app.use('/api/staff',verifyToken, requireRole("staff"),staffRouter)
app.use((err,req,res,next)=>
{
    console.log(err)
    res.status(err.status || 500).send({error:err.message || "Internal Server Error"})
})


app.get('/', (req, res) => {
  res.send('Hello World');
});


// TEMPORARY: paste into index.js after your routes to test emitters.
// Delete before submitting.
import { emitNewOrder, emitLowStock } from "./socket/emmiters.js";

app.post("/api/dev/emit", verifyToken, requireRole("staff"), (req, res) => {
  emitNewOrder({
    id: 999, status: "placed", total: 1250, payment_status: "pending",
    delivery_address: "Test address", customer_name: "Test",
    items: [{ menu_item_id: 1, name: "Zinger Burger", quantity: 2, unit_price: 625 }],
  });
  emitLowStock({ id: 1, name: "Cheese slice", stock_qty: 3,
                 low_stock_threshold: 20, unit: "pcs" });
  res.send({ ok: true });
});

export default app;
