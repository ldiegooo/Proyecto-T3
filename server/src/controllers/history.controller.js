import { query } from "../config/db.js";

/**
 * GET /api/history
 * Consulta el historial unificado (compras individuales + membresías) desde
 * v_user_purchase_history filtrando estrictamente por req.user.id.
 */
export async function getMyHistory(req, res, next) {
  try {
    const result = await query(
      `SELECT
         operation_type,
         operation_id,
         user_id,
         concept,
         detail,
         amount_paid,
         payment_reference,
         created_at
       FROM v_user_purchase_history
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    const items = result.rows.map((row) => ({
      operationType: row.operation_type,
      operationId: row.operation_id,
      concept: row.concept,
      detail: row.detail,
      amountPaid: Number.parseFloat(row.amount_paid),
      paymentReference: row.payment_reference,
      createdAt: row.created_at,
    }));

    const totalSpent = Number(
      items.reduce((acc, item) => acc + item.amountPaid, 0).toFixed(2)
    );

    return res.status(200).json({
      items,
      summary: {
        totalOperations: items.length,
        totalSpent,
      },
    });
  } catch (err) {
    return next(err);
  }
}
