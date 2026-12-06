import { AppError } from "../middlewares/error.middleware.js";
import {
  importTmdbItemToCatalog,
  searchTmdbCatalog,
} from "../services/tmdb.service.js";

const SEARCH_ALLOWED_TYPES = new Set(["pelicula", "serie", "todos"]);
const IMPORT_ALLOWED_TYPES = new Set(["pelicula", "serie"]);

/**
 * GET /api/tmdb/search?q=<texto>&tipo=<pelicula|serie|todos>
 * Busca títulos externos en TMDB desde Express sin exponer la API Key al navegador.
 */
export async function searchTmdb(req, res, next) {
  try {
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const rawTipo =
      typeof req.query.tipo === "string" && req.query.tipo.trim()
        ? req.query.tipo.trim().toLowerCase()
        : "todos";

    if (rawQuery.length < 2 || rawQuery.length > 100) {
      throw new AppError(
        400,
        "El parámetro de búsqueda 'q' debe tener al menos 2 caracteres.",
        "VALIDATION_TMDB_QUERY"
      );
    }

    if (!SEARCH_ALLOWED_TYPES.has(rawTipo)) {
      throw new AppError(
        400,
        "El parámetro 'tipo' debe ser 'pelicula', 'serie' o 'todos'.",
        "VALIDATION_TMDB_TYPE"
      );
    }

    const items = await searchTmdbCatalog(rawQuery, rawTipo);
    return res.status(200).json(items);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/tmdb/import
 * Importa de forma idempotente un título de TMDB hacia catalog_items para habilitar
 * compras individuales o referencias relacionales en PostgreSQL.
 */
export async function importTmdbItem(req, res, next) {
  try {
    const rawExternalId = String(req.body?.externalId ?? "").trim();
    const rawTipo =
      typeof req.body?.tipo === "string" ? req.body.tipo.trim().toLowerCase() : "";

    if (!/^\d+$/.test(rawExternalId) || Number(rawExternalId) < 1) {
      throw new AppError(
        400,
        "Debes enviar un 'externalId' numérico válido de TMDB.",
        "VALIDATION_TMDB_EXTERNAL_ID"
      );
    }

    if (!IMPORT_ALLOWED_TYPES.has(rawTipo)) {
      throw new AppError(
        400,
        "El campo 'tipo' debe ser 'pelicula' o 'serie'.",
        "VALIDATION_TMDB_IMPORT_TYPE"
      );
    }

    const { created, item } = await importTmdbItemToCatalog(rawExternalId, rawTipo);
    return res.status(created ? 201 : 200).json(item);
  } catch (err) {
    return next(err);
  }
}
