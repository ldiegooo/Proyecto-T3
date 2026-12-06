import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./error.middleware.js";

/**
 * Extrae el token JWT del encabezado Authorization con esquema Bearer.
 */
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== "string") {
    return null;
  }

  const [scheme, token] = authHeader.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) {
    return null;
  }

  return token;
}

/**
 * Decodifica el payload del JWT y construye el objeto req.user estandarizado.
 */
function parseVerifiedUser(payload) {
  const userId = Number(payload?.id ?? payload?.sub);
  if (!Number.isSafeInteger(userId) || userId < 1 || !payload?.email) {
    return null;
  }

  return {
    id: userId,
    email: payload.email,
    fullName: payload.fullName || "",
  };
}

/**
 * Middleware obligatorio: exige un JWT válido en Authorization: Bearer <token>.
 * Si falta, es inválido o expiró, responde con HTTP 401.
 */
export function requireAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next(
      new AppError(
        401,
        "Autenticación requerida. Envía un token Bearer válido.",
        "AUTH_TOKEN_MISSING"
      )
    );
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = parseVerifiedUser(payload);

    if (!user) {
      return next(
        new AppError(401, "El token de sesión es inválido.", "AUTH_TOKEN_INVALID")
      );
    }

    req.user = user;
    return next();
  } catch (err) {
    const isExpired = err?.name === "TokenExpiredError";
    return next(
      new AppError(
        401,
        isExpired
          ? "La sesión ha expirado. Inicia sesión nuevamente."
          : "El token de sesión es inválido.",
        isExpired ? "AUTH_TOKEN_EXPIRED" : "AUTH_TOKEN_INVALID"
      )
    );
  }
}

/**
 * Middleware opcional: adjunta req.user si viene un token Bearer válido;
 * si no viene token o expiró, continúa sin bloquear la petición pública.
 */
export function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = parseVerifiedUser(payload);
    if (user) {
      req.user = user;
    }
  } catch {
    // En rutas públicas (como catálogo) se ignora un token inválido/expirado
  }

  return next();
}
