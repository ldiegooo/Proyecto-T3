import { Router } from "express";
import {
  createPurchase,
  getMyPurchasedItems,
} from "../controllers/purchases.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas de compras requieren sesión autenticada y aíslan por req.user.id
router.use(requireAuth);

router.post("/", createPurchase);
router.get("/my-items", getMyPurchasedItems);

export default router;
