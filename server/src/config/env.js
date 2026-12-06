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

function normalizeUrl(rawUrl) {
  const value = (rawUrl || "").trim();
  if (!value) return "";
  return value.replace(/\/+$/, "");
}

const nodeEnv = (process.env.NODE_ENV || "development").trim();
const frontendUrl =
  normalizeUrl(process.env.FRONTEND_URL) ||
  (nodeEnv === "production" ? "" : "http://localhost:5173");

if (nodeEnv === "production" && !frontendUrl) {
  throw new Error("Configuración inválida: FRONTEND_URL es obligatorio en producción.");
}

// Validación obligatoria del secreto para firmar y verificar tokens JWT
const jwtSecret = (process.env.JWT_SECRET || "").trim();
if (!jwtSecret) {
  throw new Error("Configuración inválida: JWT_SECRET es obligatorio en server/.env.");
}

const jwtExpiresIn = (process.env.JWT_EXPIRES_IN || "7d").trim() || "7d";

// Configuración opcional para consumo de API externa TMDB desde Express
const tmdbApiKey = (process.env.TMDB_API_KEY || "").trim();
const tmdbBaseUrl =
  normalizeUrl(process.env.TMDB_BASE_URL) || "https://api.themoviedb.org/3";

export const env = Object.freeze({
  NODE_ENV: nodeEnv,
  PORT: parsePort(process.env.PORT, 3001),
  FRONTEND_URL: frontendUrl,
  DATABASE_URL: (process.env.DATABASE_URL || "").trim(),
  DATABASE_SSL_CA_PATH: (process.env.DATABASE_SSL_CA_PATH || "").trim(),
  jwtSecret,
  jwtExpiresIn,
  tmdbApiKey,
  tmdbBaseUrl,
});
