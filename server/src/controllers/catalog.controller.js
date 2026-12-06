import { query } from "../config/db.js";
import { AppError } from "../middlewares/error.middleware.js";

const ALLOWED_TYPES = new Set(["todos", "pelicula", "serie"]);

/**
 * Transforma una fila de catalog_items al contrato JSON esperado por el frontend.
 */
function formatCatalogItem(row, includePurchased = false) {
  const generos = Array.isArray(row.generos) ? row.generos : [];

  const item = {
    id: row.id,
    titulo: row.title,
    tipo: row.content_type,
    genero: generos[0] || "Sin género",
    generos,
    anio: row.release_year,
    duracion: row.duration_label,
    temporadas: row.seasons_count,
    sinopsis: row.synopsis,
    destacado: row.is_featured,
    poster: row.poster_path,
    backdrop: row.backdrop_path,
    color: [row.color_primary || "#1e3a8a", row.color_secondary || "#60a5fa"],
    precio: Number.parseFloat(row.individual_price),
    fuente: row.external_source,
  };

  if (includePurchased) {
    item.comprado = Boolean(row.comprado);
  }

  return item;
}

/**
 * GET /api/generos
 * Lista todos los géneros ordenados alfabéticamente por nombre.
 */
export async function getGenres(_req, res, next) {
  try {
    const result = await query(
      `SELECT id, name, slug, tmdb_genre_id
       FROM genres
       ORDER BY name ASC`
    );

    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/titulos
 * Lista los títulos activos con sus géneros agregados y filtros opcionales
 * (busqueda, tipo, genero). Si hay sesión activa, adjunta si ya fue comprado.
 */
export async function getCatalogItems(req, res, next) {
  try {
    const { busqueda, tipo, genero } = req.query;

    if (
      (busqueda !== undefined && typeof busqueda !== "string") ||
      (tipo !== undefined && typeof tipo !== "string") ||
      (genero !== undefined && typeof genero !== "string")
    ) {
      throw new AppError(
        400,
        "Los parámetros de filtrado deben enviarse como valores simples.",
        "VALIDATION_FILTER_FORMAT"
      );
    }

    if (tipo !== undefined && !ALLOWED_TYPES.has(tipo)) {
      throw new AppError(
        400,
        "El filtro tipo debe ser 'todos', 'pelicula' o 'serie'.",
        "VALIDATION_CONTENT_TYPE"
      );
    }

    if (
      (busqueda !== undefined && busqueda.length > 100) ||
      (genero !== undefined && genero.length > 80)
    ) {
      throw new AppError(
        400,
        "Uno de los filtros excede la longitud máxima permitida.",
        "VALIDATION_FILTER_LENGTH"
      );
    }

    const params = [];
    const conditions = ["ci.is_active = TRUE"];

    let purchasedSelect = "FALSE AS comprado";
    if (req.user?.id) {
      params.push(req.user.id);
      purchasedSelect = `EXISTS (
        SELECT 1
        FROM purchases p
        WHERE p.user_id = $${params.length}
          AND p.catalog_item_id = ci.id
      ) AS comprado`;
    }

    if (busqueda && busqueda.trim()) {
      params.push(`%${busqueda.trim()}%`);
      conditions.push(`ci.title ILIKE $${params.length}`);
    }

    if (tipo && tipo !== "todos") {
      params.push(tipo);
      conditions.push(`ci.content_type = $${params.length}`);
    }

    if (genero && genero.trim() && genero !== "todos") {
      params.push(genero.trim());
      conditions.push(`EXISTS (
        SELECT 1
        FROM catalog_item_genres cig_filter
        JOIN genres g_filter ON g_filter.id = cig_filter.genre_id
        WHERE cig_filter.catalog_item_id = ci.id
          AND (
            LOWER(g_filter.name) = LOWER($${params.length})
            OR LOWER(g_filter.slug) = LOWER($${params.length})
          )
      )`);
    }

    const sql = `
      SELECT
        ci.id,
        ci.title,
        ci.content_type,
        ci.release_year,
        ci.duration_label,
        ci.seasons_count,
        ci.synopsis,
        ci.is_featured,
        ci.poster_path,
        ci.backdrop_path,
        ci.color_primary,
        ci.color_secondary,
        ci.individual_price,
        ci.external_source,
        ${purchasedSelect},
        COALESCE(
          ARRAY_AGG(g.name ORDER BY g.name) FILTER (WHERE g.id IS NOT NULL),
          '{}'
        ) AS generos
      FROM catalog_items ci
      LEFT JOIN catalog_item_genres cig ON cig.catalog_item_id = ci.id
      LEFT JOIN genres g ON g.id = cig.genre_id
      WHERE ${conditions.join(" AND ")}
      GROUP BY ci.id
      ORDER BY ci.id ASC
    `;

    const result = await query(sql, params);
    const includePurchased = Boolean(req.user?.id);

    return res.status(200).json(
      result.rows.map((row) => formatCatalogItem(row, includePurchased))
    );
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/titulos/:id
 * Obtiene el detalle completo de un título por ID e indica si el usuario
 * autenticado ya realizó su compra individual.
 */
export async function getCatalogItemById(req, res, next) {
  try {
    const itemId = Number(req.params.id);
    if (!Number.isSafeInteger(itemId) || itemId < 1) {
      throw new AppError(
        400,
        "El identificador del título debe ser un entero positivo.",
        "VALIDATION_ITEM_ID"
      );
    }

    const params = [itemId];
    let purchasedSelect = "FALSE AS comprado";

    if (req.user?.id) {
      params.push(req.user.id);
      purchasedSelect = `EXISTS (
        SELECT 1
        FROM purchases p
        WHERE p.user_id = $2
          AND p.catalog_item_id = ci.id
      ) AS comprado`;
    }

    const sql = `
      SELECT
        ci.id,
        ci.title,
        ci.content_type,
        ci.release_year,
        ci.duration_label,
        ci.seasons_count,
        ci.synopsis,
        ci.is_featured,
        ci.poster_path,
        ci.backdrop_path,
        ci.color_primary,
        ci.color_secondary,
        ci.individual_price,
        ci.external_source,
        ${purchasedSelect},
        COALESCE(
          ARRAY_AGG(g.name ORDER BY g.name) FILTER (WHERE g.id IS NOT NULL),
          '{}'
        ) AS generos
      FROM catalog_items ci
      LEFT JOIN catalog_item_genres cig ON cig.catalog_item_id = ci.id
      LEFT JOIN genres g ON g.id = cig.genre_id
      WHERE ci.id = $1
        AND ci.is_active = TRUE
      GROUP BY ci.id
    `;

    const result = await query(sql, params);

    if (result.rowCount === 0) {
      throw new AppError(404, "Título no encontrado.", "CATALOG_ITEM_NOT_FOUND");
    }

    const includePurchased = Boolean(req.user?.id);
    return res.status(200).json(formatCatalogItem(result.rows[0], includePurchased));
  } catch (err) {
    return next(err);
  }
}
