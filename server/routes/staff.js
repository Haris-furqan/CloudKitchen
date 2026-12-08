import { Router } from "express";
const staffRouter = Router();

staffRouter.get("/",  listStaff);
staffRouter.post("/", addStaff);

export default staffRouter;