import crypto from "node:crypto";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../middlewares/error.middleware.js";

/**
 * Genera una referencia única de pago simulado para compras individuales.
 */
function generatePurchaseReference() {
  const randomSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PONY-CMP-${Date.now()}-${randomSuffix}`;
}

/**
 * POST /api/purchases
 * Registra una compra individual simulada dentro de una transacción PostgreSQL,
 * tomando siempre el precio oficial desde catalog_items en servidor.
 */
export async function createPurchase(req, res, next) {
  try {
    const catalogItemId = Number(req.body?.catalogItemId);
    if (!Number.isSafeInteger(catalogItemId) || catalogItemId < 1) {
      throw new AppError(
        400,
        "El campo 'catalogItemId' debe ser un número entero positivo.",
        "VALIDATION_CATALOG_ITEM_ID"
      );
    }

    const userId = req.user.id;

    const receipt = await withTransaction(async (client) => {
      // Bloquea la fila del usuario para serializar compras concurrentes de la misma cuenta
      const userCheck = await client.query(
        "SELECT id FROM users WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (userCheck.rowCount === 0) {
        throw new AppError(401, "El usuario de la sesión no existe.", "AUTH_USER_NOT_FOUND");
      }

      // 1. Verificar que el título exista y esté activo
      const itemResult = await client.query(
        `SELECT id, title, content_type, individual_price
         FROM catalog_items
         WHERE id = $1
           AND is_active = TRUE
         LIMIT 1`,
        [catalogItemId]
      );

      if (itemResult.rowCount === 0) {
        throw new AppError(
          404,
          "El título solicitado no existe o no se encuentra disponible.",
          "CATALOG_ITEM_NOT_FOUND"
        );
      }

      // 2. Verificar que el usuario no haya comprado previamente el mismo título
      const duplicateCheck = await client.query(
        `SELECT id
         FROM purchases
         WHERE user_id = $1
           AND catalog_item_id = $2
         LIMIT 1`,
        [userId, catalogItemId]
      );

      if (duplicateCheck.rowCount > 0) {
        throw new AppError(
          409,
          "Ya adquiriste este título anteriormente.",
          "PURCHASE_ALREADY_EXISTS"
        );
      }

      const item = itemResult.rows[0];
      const paymentReference = generatePurchaseReference();

      // 3 y 4. Insertar compra con snapshot comercial y monto tomado de BD
      let insertResult;
      try {
        insertResult = await client.query(
          `INSERT INTO purchases (
             user_id,
             catalog_item_id,
             item_title_snapshot,
             content_type_snapshot,
             amount_paid,
             payment_reference
           )
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING
             id,
             user_id,
             catalog_item_id,
             item_title_snapshot,
             content_type_snapshot,
             amount_paid,
             payment_reference,
             purchased_at`,
          [
            userId,
            item.id,
            item.title,
            item.content_type,
            item.individual_price,
            paymentReference,
          ]
        );
      } catch (dbErr) {
        if (dbErr?.code === "23505") {
          throw new AppError(
            409,
            "Ya adquiriste este título anteriormente.",
            "PURCHASE_ALREADY_EXISTS"
          );
        }
        throw dbErr;
      }

      const row = insertResult.rows[0];
      return {
        id: row.id,
        userId: row.user_id,
        catalogItemId: row.catalog_item_id,
        title: row.item_title_snapshot,
        contentType: row.content_type_snapshot,
        amountPaid: Number.parseFloat(row.amount_paid),
        paymentReference: row.payment_reference,
        purchasedAt: row.purchased_at,
      };
    });

    return res.status(201).json(receipt);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/purchases/my-items
 * Devuelve exclusivamente los títulos comprados por el usuario autenticado.
 */
export async function getMyPurchasedItems(req, res, next) {
  try {
    const result = await query(
      `SELECT
         p.id AS purchase_id,
         p.amount_paid,
         p.payment_reference,
         p.purchased_at,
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
         COALESCE(
           ARRAY_AGG(g.name ORDER BY g.name) FILTER (WHERE g.id IS NOT NULL),
           '{}'
         ) AS generos
       FROM purchases p
       JOIN catalog_items ci ON ci.id = p.catalog_item_id
       LEFT JOIN catalog_item_genres cig ON cig.catalog_item_id = ci.id
       LEFT JOIN genres g ON g.id = cig.genre_id
       WHERE p.user_id = $1
       GROUP BY p.id, ci.id
       ORDER BY p.purchased_at DESC`,
      [req.user.id]
    );

    const items = result.rows.map((row) => {
      const generos = Array.isArray(row.generos) ? row.generos : [];
      return {
        purchaseId: row.purchase_id,
        amountPaid: Number.parseFloat(row.amount_paid),
        paymentReference: row.payment_reference,
        purchasedAt: row.purchased_at,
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
        comprado: true,
      };
    });

    return res.status(200).json(items);
  } catch (err) {
    return next(err);
  }
}
