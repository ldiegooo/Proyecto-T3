import { Router } from "express";
import { getMe, login, register } from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Registro e inicio de sesión públicos
router.post("/register", register);
router.post("/login", login);

// Perfil actual protegido con JWT
router.get("/me", requireAuth, getMe);

export default router;
