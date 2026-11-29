import {Router} from 'express';
import { getProfile, registerUser,login } from '../controllers/users.js';
import { verifyToken } from '../middleware/verifyToken.js';
const userRouter = Router();

userRouter.post("/register",registerUser);
userRouter.get('/profile/:id',getProfile);
userRouter.post('/login',login)
userRouter.get("/me",verifyToken,(req,res)=>
{
    res.send({'user':req.user});
})
export default userRouter;
