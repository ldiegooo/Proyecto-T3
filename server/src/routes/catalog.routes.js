import { Router } from "express";
import {
  getCatalogItemById,
  getCatalogItems,
  getGenres,
} from "../controllers/catalog.controller.js";
import { optionalAuth } from "../middlewares/auth.middleware.js";

const router = Router();

// Catálogo de géneros normalizados
router.get("/generos", getGenres);

// Listado y detalle de títulos (con autenticación opcional para estado de compra)
router.get("/titulos", optionalAuth, getCatalogItems);
router.get("/titulos/:id", optionalAuth, getCatalogItemById);

export default router;
