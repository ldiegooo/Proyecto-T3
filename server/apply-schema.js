import { readFile } from "node:fs/promises";
import { pool } from "./db.js";

try {
  const schema = await readFile(new URL("../database/schema.sql", import.meta.url), "utf8");
  await pool.query(schema);
  console.log("Esquema de PonyCine aplicado correctamente.");
} finally {
  await pool.end();
}
