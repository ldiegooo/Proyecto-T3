import app from "./app.js";
import { env } from "./config/env.js";
import { closePool, isDatabaseConfigured } from "./config/db.js";

const server = app.listen(env.PORT, () => {
  console.log(
    `[PonyCine API] Servidor activo en http://localhost:${env.PORT} (entorno: ${env.NODE_ENV})`
  );
  console.log(`[PonyCine API] CORS permitido para: ${env.FRONTEND_URL}`);
  console.log(
    `[PonyCine API] DATABASE_URL configurada: ${isDatabaseConfigured() ? "sí" : "no (pendiente en server/.env)"}`
  );
});

async function gracefulShutdown(signal) {
  console.log(`\n[PonyCine API] Señal ${signal} recibida. Cerrando servidor...`);
  server.close(async () => {
    try {
      await closePool();
    } finally {
      process.exit(0);
    }
  });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
