import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { env, serverRootDir } from "./env.js";
import { AppError } from "../middlewares/error.middleware.js";

const { Pool } = pg;

const TLS_CERT_ERROR_CODES = new Set([
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "CERT_HAS_EXPIRED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

function isLoopbackHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function loadCaCertificateIfConfigured() {
  if (!env.DATABASE_SSL_CA_PATH) return undefined;

  const resolvedCaPath = path.isAbsolute(env.DATABASE_SSL_CA_PATH)
    ? env.DATABASE_SSL_CA_PATH
    : path.resolve(serverRootDir, env.DATABASE_SSL_CA_PATH);

  if (!fs.existsSync(resolvedCaPath)) {
    throw new AppError(
      503,
      "No se encontró el archivo de certificado CA configurado para la base de datos.",
      "DB_SSL_CA_NOT_FOUND"
    );
  }

  return fs.readFileSync(resolvedCaPath, "utf8");
}

function createDatabasePool() {
  if (!env.DATABASE_URL) {
    return { pool: null, initError: null, configured: false };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(env.DATABASE_URL);
  } catch {
    return {
      pool: null,
      configured: true,
      initError: new AppError(
        503,
        "La configuración de conexión a la base de datos tiene un formato inválido.",
        "DB_INVALID_URL"
      ),
    };
  }

  const sslMode = (parsedUrl.searchParams.get("sslmode") || "").toLowerCase();

  if (sslMode === "no-verify") {
    return {
      pool: null,
      configured: true,
      initError: new AppError(
        503,
        "Configuración SSL insegura rechazada: no se permite desactivar la verificación de certificados.",
        "DB_INSECURE_SSLMODE"
      ),
    };
  }

  let caCertificate;
  try {
    caCertificate = loadCaCertificateIfConfigured();
  } catch (caErr) {
    return { pool: null, configured: true, initError: caErr };
  }

  // Eliminamos sslmode de la URL para evitar que pg-connection-string sobrescriba el objeto `ssl` explícito
  parsedUrl.searchParams.delete("sslmode");

  const disableSslForLocal = isLoopbackHost(parsedUrl.hostname) && sslMode === "disable";

  // Para PostgreSQL en Supabase (y cualquier host remoto) mantenemos verificación estricta de certificados
  const sslConfig = disableSslForLocal
    ? false
    : {
        rejectUnauthorized: true,
        ...(caCertificate ? { ca: caCertificate } : {}),
      };

  const instance = new Pool({
    connectionString: parsedUrl.toString(),
    ssl: sslConfig,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  instance.on("error", (err) => {
    console.error(`[DB POOL] Error inesperado en cliente inactivo (code=${err?.code || "UNKNOWN"})`);
  });

  return { pool: instance, initError: null, configured: true };
}

const dbState = createDatabasePool();

export function isDatabaseConfigured() {
  return dbState.configured && !dbState.initError;
}

export async function verifyDatabaseConnection() {
  if (!dbState.configured) {
    throw new AppError(
      503,
      "La conexión a la base de datos aún no está configurada.",
      "DB_NOT_CONFIGURED"
    );
  }

  if (dbState.initError) {
    throw dbState.initError;
  }

  try {
    const result = await dbState.pool.query("SELECT NOW() AS fecha_servidor");
    return result.rows[0]?.fecha_servidor;
  } catch (err) {
    const code = err?.code || "DB_QUERY_FAILED";

    if (TLS_CERT_ERROR_CODES.has(code)) {
      console.error(
        `[DB SSL] Falló la verificación del certificado TLS (${code}). ` +
          "Descarga el certificado raíz de Supabase (prod-ca-2021.crt) y configura DATABASE_SSL_CA_PATH en server/.env."
      );
      throw new AppError(
        503,
        "Error de verificación de certificado SSL al conectar con la base de datos.",
        code
      );
    }

    console.error(`[DB] Falló la consulta de verificación PostgreSQL (code=${code})`);
    throw new AppError(
      503,
      "No fue posible establecer conexión con la base de datos.",
      code
    );
  }
}

export async function query(text, params) {
  if (!dbState.configured) {
    throw new AppError(
      503,
      "La conexión a la base de datos aún no está configurada.",
      "DB_NOT_CONFIGURED"
    );
  }
  if (dbState.initError) {
    throw dbState.initError;
  }
  return dbState.pool.query(text, params);
}

/**
 * Ejecuta un bloque de operaciones dentro de una transacción PostgreSQL real
 * (BEGIN -> COMMIT / ROLLBACK) sobre una misma conexión del pool.
 */
export async function withTransaction(callback) {
  if (!dbState.configured) {
    throw new AppError(
      503,
      "La conexión a la base de datos aún no está configurada.",
      "DB_NOT_CONFIGURED"
    );
  }
  if (dbState.initError) {
    throw dbState.initError;
  }

  const client = await dbState.pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackErr) {
      console.error(
        `[DB TX] Error al revertir transacción (code=${rollbackErr?.code || "UNKNOWN"})`
      );
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (dbState.pool) {
    await dbState.pool.end();
  }
}
