import { Router } from "express";
import { getMyHistory } from "../controllers/history.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Historial privado exclusivo del usuario autenticado
router.get("/", requireAuth, getMyHistory);

export default router;
