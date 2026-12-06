import { Router } from "express";
import { importTmdbItem, searchTmdb } from "../controllers/tmdb.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Búsqueda pública en TMDB intermediada por Express
router.get("/search", searchTmdb);

// Importación idempotente a catalog_items (requiere sesión activa)
router.post("/import", requireAuth, importTmdbItem);

export default router;
