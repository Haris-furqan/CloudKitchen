import { Router } from "express";
import { verifyToken, requireRole } from "../middleware/auth.js";
import {
  listIngredients, addIngredient, updateIngredient,
  restockIngredient, logWastage, listStockMovements,
  getRecipe, putRecipe,
} from "../controllers/inventoryController.js";

const router = Router();

// Applied per route (not router.use), so it never blocks other routers mounted on /api.
const staffOnly = [verifyToken, requireRole("staff")];

router.get("/ingredients", staffOnly, listIngredients);
router.post("/ingredients", staffOnly, addIngredient);
router.patch("/ingredients/:id", staffOnly, updateIngredient);
router.post("/ingredients/:id/restock", staffOnly, restockIngredient);
router.post("/ingredients/:id/wastage", staffOnly, logWastage);

router.get("/stock-movements", staffOnly, listStockMovements);

router.get("/recipes/:menuItemId", staffOnly, getRecipe);
router.put("/recipes/:menuItemId", staffOnly, putRecipe);

export default router;