import { env } from "../config/env.js";

export class AppError extends Error {
  constructor(statusCode, publicMessage, code = "APP_ERROR") {
    super(publicMessage);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
    this.code = code;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: "Recurso o ruta no encontrada.",
  });
}

// Middleware centralizado de errores (4 argumentos requeridos por Express)
export function errorHandler(err, req, res, _next) {
  // Cuerpo JSON malformado enviado por el cliente
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      ok: false,
      error: "El cuerpo de la solicitud no contiene un formato JSON válido.",
    });
  }

  const isControlled = err instanceof AppError;
  const statusCode = isControlled ? err.statusCode : 500;
  const errorCode = isControlled ? err.code : err?.code || "INTERNAL_SERVER_ERROR";
  const publicMessage = isControlled
    ? err.publicMessage
    : "Ocurrió un error interno en el servidor.";

  // Registro seguro en servidor: sin cadenas de conexión, credenciales ni stacktraces sensibles en respuestas HTTP
  if (env.NODE_ENV !== "test") {
    console.error(
      `[ERROR] ${req.method} ${req.originalUrl} -> status=${statusCode} code=${errorCode}`
    );
  }

  return res.status(statusCode).json({
    ok: false,
    error: publicMessage,
  });
}
