import { env } from "../config/env.js";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../middlewares/error.middleware.js";

const TMDB_IMAGE_W500 = "https://image.tmdb.org/t/p/w500";
const TMDB_IMAGE_W780 = "https://image.tmdb.org/t/p/w780";

// Diccionario de respaldo para géneros oficiales de TMDB (incluyendo IDs propios de TV)
const TMDB_FALLBACK_GENRES = new Map([
  [28, "Acción"],
  [12, "Aventura"],
  [16, "Animación"],
  [35, "Comedia"],
  [80, "Crimen"],
  [99, "Documental"],
  [18, "Drama"],
  [10751, "Familia"],
  [14, "Fantasía"],
  [36, "Historia"],
  [27, "Terror"],
  [10402, "Música"],
  [9648, "Misterio"],
  [10749, "Romance"],
  [878, "Ciencia ficción"],
  [53, "Suspenso"],
  [10752, "Bélica"],
  [37, "Western"],
  [10759, "Acción"], // Action & Adventure en TV
  [10765, "Ciencia ficción"], // Sci-Fi & Fantasy en TV
]);

// Equivalencia de géneros compuestos de TV hacia IDs de genres.tmdb_genre_id locales
const TV_GENRE_EQUIVALENTS = new Map([
  [10759, [28]],
  [10765, [878, 14]],
]);

// Paletas de respaldo deterministas para títulos externos sin póster
const COLOR_PALETTES = [
  ["#1e3a8a", "#60a5fa"],
  ["#312e81", "#818cf8"],
  ["#0f172a", "#38bdf8"],
  ["#14532d", "#4ade80"],
  ["#4c1d95", "#a78bfa"],
];

/**
 * Calcula el precio comercial en MXN según tipo de contenido y año de estreno:
 * - Película >= año actual - 1: $79 | anterior: $49
 * - Serie    >= año actual - 1: $129 | anterior: $89
 */
export function calculateTmdbPrice(tipo, releaseYear) {
  const currentYear = new Date().getFullYear();
  const isRecent = releaseYear >= currentYear - 1;

  if (tipo === "serie") {
    return isRecent ? 129 : 89;
  }
  return isRecent ? 79 : 49;
}

function parseReleaseYear(rawDate) {
  const currentYear = new Date().getFullYear();
  if (!rawDate || typeof rawDate !== "string") {
    return currentYear;
  }
  const year = Number.parseInt(rawDate.slice(0, 4), 10);
  if (!Number.isInteger(year) || year < 1888 || year > 2100) {
    return currentYear;
  }
  return year;
}

function pickPalette(seedNumber) {
  const index = Math.abs(Number(seedNumber) || 0) % COLOR_PALETTES.length;
  return COLOR_PALETTES[index];
}

/**
 * Realiza una petición HTTP autenticada hacia la API oficial de TMDB.
 * Soporta tanto API Key v3 (?api_key=...) como Read Access Token v4 (Bearer).
 */
async function fetchFromTmdb(endpointPath, searchParams = {}) {
  if (!env.tmdbApiKey) {
    throw new AppError(
      503,
      "TMDB_API_KEY no configurada en el servidor",
      "TMDB_NOT_CONFIGURED"
    );
  }

  const url = new URL(`${env.tmdbBaseUrl}${endpointPath}`);
  url.searchParams.set("language", "es-MX");

  for (const [key, value] of Object.entries(searchParams)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const headers = { Accept: "application/json" };
  // Si la credencial empieza con "eyJ" es un token Bearer v4; de lo contrario es API Key v3
  if (env.tmdbApiKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${env.tmdbApiKey}`;
  } else {
    url.searchParams.set("api_key", env.tmdbApiKey);
  }

  let response;
  try {
    response = await fetch(url.toString(), {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new AppError(
      502,
      "No fue posible comunicarse con el servicio externo de TMDB.",
      "TMDB_NETWORK_ERROR"
    );
  }

  if (response.status === 404) {
    throw new AppError(
      404,
      "No se encontró el contenido solicitado en TMDB.",
      "TMDB_NOT_FOUND"
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new AppError(
      502,
      "La credencial configurada para TMDB fue rechazada por el proveedor.",
      "TMDB_AUTH_REJECTED"
    );
  }

  if (!response.ok) {
    throw new AppError(
      502,
      "El servicio de TMDB respondió con un estado inesperado.",
      "TMDB_UPSTREAM_ERROR"
    );
  }

  return response.json();
}

/**
 * Obtiene el mapa de géneros locales indexado por tmdb_genre_id.
 */
async function getLocalGenreMap() {
  const result = await query(
    "SELECT tmdb_genre_id, name FROM genres WHERE tmdb_genre_id IS NOT NULL"
  );
  const map = new Map(TMDB_FALLBACK_GENRES);
  for (const row of result.rows) {
    map.set(row.tmdb_genre_id, row.name);
  }
  return map;
}

/**
 * Busca películas y/o series en TMDB y las adapta al contrato visual de PonyCine.
 */
export async function searchTmdbCatalog(searchText, tipo = "todos") {
  if (!env.tmdbApiKey) {
    throw new AppError(
      503,
      "TMDB_API_KEY no configurada en el servidor",
      "TMDB_NOT_CONFIGURED"
    );
  }

  let endpoint = "/search/multi";
  if (tipo === "pelicula") endpoint = "/search/movie";
  if (tipo === "serie") endpoint = "/search/tv";

  const [tmdbData, genreMap] = await Promise.all([
    fetchFromTmdb(endpoint, { query: searchText, include_adult: "false", page: 1 }),
    getLocalGenreMap(),
  ]);

  const rawResults = Array.isArray(tmdbData?.results) ? tmdbData.results : [];

  return rawResults
    .filter((item) => {
      if (tipo === "pelicula") return true;
      if (tipo === "serie") return true;
      return item.media_type === "movie" || item.media_type === "tv";
    })
    .map((item) => {
      const itemTipo =
        tipo === "pelicula"
          ? "pelicula"
          : tipo === "serie"
            ? "serie"
            : item.media_type === "tv"
              ? "serie"
              : "pelicula";

      const titulo = (item.title || item.name || "Sin título").trim();
      const anio = parseReleaseYear(item.release_date || item.first_air_date);
      const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : [];
      const generos = [
        ...new Set(
          genreIds
            .map((gid) => genreMap.get(gid))
            .filter(Boolean)
        ),
      ];
      const [c1, c2] = pickPalette(item.id);

      return {
        id: `tmdb-${itemTipo}-${item.id}`,
        externalId: String(item.id),
        titulo,
        tipo: itemTipo,
        genero: generos[0] || "General",
        generos,
        anio,
        duracion: itemTipo === "pelicula" ? "Película TMDB" : null,
        temporadas: itemTipo === "serie" ? 1 : null,
        sinopsis:
          (item.overview || "").trim() || "Sin sinopsis disponible en español.",
        destacado: false,
        poster: item.poster_path ? `${TMDB_IMAGE_W500}${item.poster_path}` : null,
        backdrop: item.backdrop_path
          ? `${TMDB_IMAGE_W780}${item.backdrop_path}`
          : null,
        color: [c1, c2],
        precio: calculateTmdbPrice(itemTipo, anio),
        fuente: "tmdb",
      };
    });
}

/**
 * Consulta el detalle oficial en TMDB y realiza un UPSERT idempotente en catalog_items,
 * vinculando sus géneros en catalog_item_genres.
 */
export async function importTmdbItemToCatalog(externalId, tipo) {
  const endpoint = tipo === "serie" ? `/tv/${externalId}` : `/movie/${externalId}`;
  const detail = await fetchFromTmdb(endpoint);

  const title = (detail.title || detail.name || "").trim();
  if (!title) {
    throw new AppError(
      502,
      "TMDB devolvió un registro incompleto sin título.",
      "TMDB_INVALID_PAYLOAD"
    );
  }

  const releaseYear = parseReleaseYear(detail.release_date || detail.first_air_date);
  const durationLabel =
    tipo === "pelicula"
      ? Number(detail.runtime) > 0
        ? `${Number(detail.runtime)} min`
        : "120 min"
      : null;
  const seasonsCount =
    tipo === "serie"
      ? Number(detail.number_of_seasons) > 0
        ? Number(detail.number_of_seasons)
        : 1
      : null;
  const synopsis =
    (detail.overview || "").trim() || "Sin sinopsis disponible en español.";
  const posterPath = detail.poster_path
    ? `${TMDB_IMAGE_W500}${detail.poster_path}`
    : null;
  const backdropPath = detail.backdrop_path
    ? `${TMDB_IMAGE_W780}${detail.backdrop_path}`
    : null;
  const [colorPrimary, colorSecondary] = pickPalette(detail.id || externalId);
  const individualPrice = calculateTmdbPrice(tipo, releaseYear);

  // Recolecta IDs de géneros de TMDB (expandiendo equivalentes de TV si aplica)
  const rawGenreIds = Array.isArray(detail.genres)
    ? detail.genres.map((g) => Number(g.id)).filter(Number.isInteger)
    : [];
  const expandedTmdbGenreIds = new Set(rawGenreIds);
  for (const gid of rawGenreIds) {
    const equivalents = TV_GENRE_EQUIVALENTS.get(gid);
    if (equivalents) {
      for (const eqId of equivalents) expandedTmdbGenreIds.add(eqId);
    }
  }

  return withTransaction(async (client) => {
    const upsertResult = await client.query(
      `INSERT INTO catalog_items (
         title,
         content_type,
         release_year,
         duration_label,
         seasons_count,
         synopsis,
         is_featured,
         poster_path,
         backdrop_path,
         color_primary,
         color_secondary,
         individual_price,
         external_source,
         external_id,
         is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, FALSE, $7, $8, $9, $10, $11, 'tmdb', $12, TRUE)
       ON CONFLICT (external_source, external_id) WHERE external_id IS NOT NULL
       DO UPDATE SET
         title            = EXCLUDED.title,
         content_type     = EXCLUDED.content_type,
         release_year     = EXCLUDED.release_year,
         duration_label   = EXCLUDED.duration_label,
         seasons_count    = EXCLUDED.seasons_count,
         synopsis         = EXCLUDED.synopsis,
         poster_path      = EXCLUDED.poster_path,
         backdrop_path    = EXCLUDED.backdrop_path,
         individual_price = EXCLUDED.individual_price,
         is_active        = TRUE,
         updated_at       = NOW()
       RETURNING
         id,
         title,
         content_type,
         release_year,
         duration_label,
         seasons_count,
         synopsis,
         is_featured,
         poster_path,
         backdrop_path,
         color_primary,
         color_secondary,
         individual_price,
         external_source,
         external_id,
         (xmax = 0) AS created`,
      [
        title,
        tipo,
        releaseYear,
        durationLabel,
        seasonsCount,
        synopsis,
        posterPath,
        backdropPath,
        colorPrimary,
        colorSecondary,
        individualPrice,
        String(externalId),
      ]
    );

    const savedRow = upsertResult.rows[0];

    if (expandedTmdbGenreIds.size > 0) {
      await client.query(
        `INSERT INTO catalog_item_genres (catalog_item_id, genre_id)
         SELECT $1, g.id
         FROM genres g
         WHERE g.tmdb_genre_id = ANY($2::int[])
         ON CONFLICT (catalog_item_id, genre_id) DO NOTHING`,
        [savedRow.id, [...expandedTmdbGenreIds]]
      );
    }

    const genresResult = await client.query(
      `SELECT g.name
       FROM catalog_item_genres cig
       JOIN genres g ON g.id = cig.genre_id
       WHERE cig.catalog_item_id = $1
       ORDER BY g.name ASC`,
      [savedRow.id]
    );

    const generos = genresResult.rows.map((r) => r.name);

    return {
      created: Boolean(savedRow.created),
      item: {
        id: savedRow.id,
        externalId: savedRow.external_id,
        titulo: savedRow.title,
        tipo: savedRow.content_type,
        genero: generos[0] || "General",
        generos,
        anio: savedRow.release_year,
        duracion: savedRow.duration_label,
        temporadas: savedRow.seasons_count,
        sinopsis: savedRow.synopsis,
        destacado: savedRow.is_featured,
        poster: savedRow.poster_path,
        backdrop: savedRow.backdrop_path,
        color: [
          savedRow.color_primary || "#1e3a8a",
          savedRow.color_secondary || "#60a5fa",
        ],
        precio: Number.parseFloat(savedRow.individual_price),
        fuente: savedRow.external_source,
      },
    };
  });
}
