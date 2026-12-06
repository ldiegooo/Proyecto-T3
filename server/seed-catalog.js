import { readFile } from "node:fs/promises";
import { pool } from "./db.js";

const client = await pool.connect();

try {
  const seed = await readFile(new URL("../database/seed.sql", import.meta.url), "utf8");
  await client.query("BEGIN");
  await client.query(seed);
  await client.query("COMMIT");
  console.log("Catálogo inicial cargado correctamente.");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
