import express from 'express'
import userRouter from './routes/userRouter.js';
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
app.use('/staff',verifyToken, requireRole("staff"),staffRouter)
app.use((err,req,res,next)=>
{
    console.log(err)
    res.status(err.status || 500).send({error:err.message || "Internal Server Error"})
})


app.get('/', (req, res) => {
  res.send('Hello World');
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, (err) => {
if(err)
{
console.log(err)}
  console.log(`Server running on port `+PORT);
});