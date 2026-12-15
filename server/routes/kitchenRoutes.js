import { Router } from "express";
import { verifyToken, requireRole } from "../middleware/auth.js";
import { listKitchenOrders } from "../controllers/kitchenController.js";

const router = Router();

router.get("/kitchen/orders", verifyToken, requireRole("staff"), listKitchenOrders);

export default router;