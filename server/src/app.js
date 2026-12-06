import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import catalogRoutes from "./routes/catalog.routes.js";
import tmdbRoutes from "./routes/tmdb.routes.js";
import purchasesRoutes from "./routes/purchases.routes.js";
import membershipsRoutes from "./routes/memberships.routes.js";
import historyRoutes from "./routes/history.routes.js";
import {
  AppError,
  errorHandler,
  notFoundHandler,
} from "./middlewares/error.middleware.js";

const app = express();

app.disable("x-powered-by");

// CORS restringido exclusivamente al origen configurado en FRONTEND_URL
app.use(
  cors({
    origin(origin, callback) {
      // Permite herramientas sin cabecera Origin (navegación directa, curl, pruebas locales)
      // y bloquea cualquier origen de navegador distinto a FRONTEND_URL
      if (!origin || origin === env.FRONTEND_URL) {
        return callback(null, true);
      }
      return callback(
        new AppError(
          403,
          "Origen no autorizado por la política CORS.",
          "CORS_ORIGIN_DENIED"
        )
      );
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));

// Rutas de salud (Fase 1)
app.use("/api/health", healthRoutes);

// Rutas de autenticación y perfil con JWT (Fase 2)
app.use("/api/auth", authRoutes);

// Rutas de catálogo: /api/generos y /api/titulos (Fase 2)
app.use("/api", catalogRoutes);

// Rutas de integración TMDB, compras, membresías e historial (Fase 3)
app.use("/api/tmdb", tmdbRoutes);
app.use("/api/purchases", purchasesRoutes);
app.use("/api/memberships", membershipsRoutes);
app.use("/api/history", historyRoutes);

// Rutas inexistentes y manejo centralizado de errores
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
