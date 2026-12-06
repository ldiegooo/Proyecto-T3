import { Router } from "express";
import {
  getMembershipPlans,
  getMyActiveMembership,
  subscribeMembership,
} from "../controllers/memberships.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Oferta pública de planes mensual y anual
router.get("/plans", getMembershipPlans);

// Operaciones personales protegidas con JWT
router.get("/me", requireAuth, getMyActiveMembership);
router.post("/subscribe", requireAuth, subscribeMembership);

export default router;
