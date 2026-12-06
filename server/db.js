import "dotenv/config";
import pg from "pg";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Falta DATABASE_URL. Configura el archivo .env antes de iniciar el servidor.");
}

export const pool = new Pool({ connectionString });

pool.on("error", (error) => {
  console.error("Error inesperado en la conexión inactiva de PostgreSQL:", error.message);
});
