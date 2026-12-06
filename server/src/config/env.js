import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const serverRootDir = path.resolve(__dirname, "../..");

// Carga server/.env sin importar desde qué directorio se ejecute el proceso
dotenv.config({ path: path.join(serverRootDir, ".env") });

function parsePort(rawPort, fallback = 3001) {
  if (!rawPort) return fallback;
  const parsed = Number.parseInt(rawPort, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error("Configuración inválida: PORT debe ser un entero entre 1 y 65535.");
  }
  return parsed;
}

function normalizeOrigin(rawOrigin) {
  const value = (rawOrigin || "").trim();
  if (!value) return "";
  return value.replace(/\/+$/, "");
}

const nodeEnv = (process.env.NODE_ENV || "development").trim();
const frontendUrl =
  normalizeOrigin(process.env.FRONTEND_URL) ||
  (nodeEnv === "production" ? "" : "http://localhost:5173");

if (nodeEnv === "production" && !frontendUrl) {
  throw new Error("Configuración inválida: FRONTEND_URL es obligatorio en producción.");
}

export const env = Object.freeze({
  NODE_ENV: nodeEnv,
  PORT: parsePort(process.env.PORT, 3001),
  FRONTEND_URL: frontendUrl,
  DATABASE_URL: (process.env.DATABASE_URL || "").trim(),
  DATABASE_SSL_CA_PATH: (process.env.DATABASE_SSL_CA_PATH || "").trim(),
});
