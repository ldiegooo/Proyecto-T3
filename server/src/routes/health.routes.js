import { Router } from "express";
import { env } from "../config/env.js";
import { verifyDatabaseConnection } from "../config/db.js";

const router = Router();

// GET /api/health
router.get("/", (_req, res) => {
  res.status(200).json({
    ok: true,
    status: "ok",
    service: "ponycine-api",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// GET /api/health/db
router.get("/db", async (_req, res, next) => {
  try {
    const fechaServidor = await verifyDatabaseConnection();
    res.status(200).json({
      ok: true,
      status: "ok",
      database: "connected",
      fecha_servidor: fechaServidor,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
