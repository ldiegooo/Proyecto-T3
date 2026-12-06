import express from "express";
import { pool } from "./db.js";

const app = express();
const tiposPermitidos = new Set(["todos", "pelicula", "serie"]);
const puerto = Number(process.env.PORT || 3000);
const consultaTitulos = `
  SELECT
    t.id,
    t.title AS titulo,
    t.type AS tipo,
    g.name AS genero,
    t.release_year AS anio,
    t.duration_minutes AS duracion_minutos,
    t.seasons AS temporadas,
    t.synopsis AS sinopsis,
    t.featured AS destacado,
    t.poster_path AS poster,
    t.color_start AS color_inicio,
    t.color_end AS color_fin
  FROM titles t
  JOIN genres g ON g.id = t.genre_id
`;

if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
  throw new Error("PORT debe ser un puerto válido entre 1 y 65535.");
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ estado: "ok", baseDatos: "conectada" });
  } catch (error) {
    console.error("No se pudo verificar la conexión con PostgreSQL:", error.message);
    res.status(503).json({ estado: "degradado", baseDatos: "desconectada" });
  }
});

app.get("/api/generos", async (_req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT name FROM genres ORDER BY name");
    res.json(rows.map((row) => row.name));
  } catch (error) {
    next(error);
  }
});

function presentarTitulo(row) {
  const titulo = {
    id: row.id,
    titulo: row.titulo,
    tipo: row.tipo,
    genero: row.genero,
    anio: row.anio,
    sinopsis: row.sinopsis,
    destacado: row.destacado,
    poster: row.poster,
    color: [row.color_inicio || "#1e3a8a", row.color_fin || "#60a5fa"],
  };

  if (row.tipo === "pelicula") {
    titulo.duracion = `${row.duracion_minutos} min`;
  } else {
    titulo.temporadas = row.temporadas;
  }
  return titulo;
}

app.get("/api/titulos", async (req, res, next) => {
  const { busqueda, tipo, genero } = req.query;

  if (
    (busqueda !== undefined && typeof busqueda !== "string") ||
    (tipo !== undefined && typeof tipo !== "string") ||
    (genero !== undefined && typeof genero !== "string")
  ) {
    return res.status(400).json({ error: "Los filtros deben ser valores únicos." });
  }

  if (tipo !== undefined && !tiposPermitidos.has(tipo)) {
    return res.status(400).json({ error: "El tipo debe ser pelicula o serie." });
  }

  if (
    (busqueda !== undefined && busqueda.length > 100) ||
    (genero !== undefined && genero.length > 80)
  ) {
    return res.status(400).json({ error: "Un filtro excede la longitud permitida." });
  }

  const condiciones = [];
  const valores = [];

  if (busqueda && busqueda.trim()) {
    valores.push(`%${busqueda.trim()}%`);
    condiciones.push(`t.title ILIKE $${valores.length}`);
  }
  if (tipo && tipo !== "todos") {
    valores.push(tipo);
    condiciones.push(`t.type = $${valores.length}`);
  }
  if (genero && genero !== "todos") {
    valores.push(genero);
    condiciones.push(`g.name = $${valores.length}`);
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
  try {
    const { rows } = await pool.query(
      `${consultaTitulos} ${where} ORDER BY t.id`,
      valores
    );
    res.json(rows.map(presentarTitulo));
  } catch (error) {
    next(error);
  }
});

app.get("/api/titulos/:id", async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: "El id debe ser un número entero positivo." });
  }

  try {
    const { rows } = await pool.query(`${consultaTitulos} WHERE t.id = $1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Título no encontrado." });
    }
    res.json(presentarTitulo(rows[0]));
  } catch (error) {
    next(error);
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Ruta de API no encontrada." });
});

app.use((error, _req, res, _next) => {
  console.error("Error en la API:", error.message);
  res.status(500).json({ error: "Error interno del servidor." });
});

app.listen(puerto, () => {
  console.log(`PonyCine API disponible en http://localhost:${puerto}`);
});
