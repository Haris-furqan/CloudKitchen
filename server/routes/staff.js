import { Router } from "express";
const staffRouter = Router();
import {listStaff,addStaff} from '../controllers/staffController.js' 
staffRouter.get("/",  listStaff);
staffRouter.post("/", addStaff);

export default staffRouter;