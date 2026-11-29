import express from 'express'
import userRouter from './routes/userRouter.js';
const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json())

app.use('/api/auth',userRouter)
app.use((err,req,res,next)=>
{
    console.log(err)
    res.status(err.status || 500).send({error:err.message || "Internal Server Error"})
})


app.get('/', (req, res) => {
  res.send('Hello World');
});

const PORT = 8000;
app.listen(PORT, (err) => {
if(err)
{
console.log(err)}
  console.log(`Server running on port `+PORT);
});