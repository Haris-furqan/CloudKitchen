import express from 'express'
import userRouter from './routes/users.js';
import dotenv from 'dotenv';
import cors from 'cors'
import staffRouter from './routes/staff.js';
import { requireRole, verifyToken } from './middleware/auth.js';
import kitchenRoutes from "./routes/kitchenRoutes.js";
import inventoryRoutes from "./routes/inventoryRoutes.js"
import menuRouter from './routes/menu.js'; // Ahsan:
import ordersRouter from './routes/orders.js'; // Ahsan:
import reportsRouter from './routes/reports.js'; // Ahsan:
import riderRouter from './routes/rider.js';
import trackingRouter from './routes/tracking.js';
import ratingsRouter from './routes/ratings.js';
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
app.use("/api", kitchenRoutes);
app.use("/api",inventoryRoutes)
app.use('/api/menu', menuRouter); // Ahsan:
app.use('/api/orders', ordersRouter); // Ahsan:
app.use('/api/reports', reportsRouter); // Ahsan:
app.use('/api/rider', riderRouter);
app.use('/api/tracking', trackingRouter);
app.use('/api/ratings', ratingsRouter);
app.use((err,req,res,next)=>
{
    console.log(err)
    res.status(err.status || 500).send({error:err.message || "Internal Server Error"})
})


app.get('/', (req, res) => {
  res.send('Hello World');
});



export default app;
