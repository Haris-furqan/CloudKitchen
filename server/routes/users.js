import {Router} from 'express';
import { getProfile, registerUser,login, me } from '../controllers/usersController.js';
import { verifyToken } from '../middleware/auth.js';
const userRouter = Router();

userRouter.post("/register",registerUser);
userRouter.get('/profile/:id',getProfile);
userRouter.post('/login',login)
userRouter.get("/me",verifyToken,me)
export default userRouter;
