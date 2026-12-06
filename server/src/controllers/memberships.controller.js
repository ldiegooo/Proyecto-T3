import crypto from "node:crypto";
import { query, withTransaction } from "../config/db.js";
import { AppError } from "../middlewares/error.middleware.js";

const ALLOWED_PLAN_CODES = new Set(["mensual", "anual"]);

function generateMembershipReference() {
  const randomSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PONY-MEM-${Date.now()}-${randomSuffix}`;
}

function formatMembership(row, fallbackPlanCode = null) {
  return {
    id: row.id,
    userId: row.user_id,
    planId: row.membership_plan_id,
    planCode: row.plan_code ?? fallbackPlanCode,
    planName: row.plan_name_snapshot,
    billingPeriod: row.billing_period_snapshot,
    amountPaid: Number.parseFloat(row.amount_paid),
    paymentReference: row.payment_reference,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
  };
}

/**
 * GET /api/memberships/plans
 * Lista los planes comerciales activos ordenados de menor a mayor precio.
 */
export async function getMembershipPlans(_req, res, next) {
  try {
    const result = await query(
      `SELECT id, code, name, billing_period, duration_days, price, description
       FROM membership_plans
       WHERE is_active = TRUE
       ORDER BY price ASC`
    );

    const plans = result.rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      billingPeriod: row.billing_period,
      durationDays: row.duration_days,
      price: Number.parseFloat(row.price),
      description: row.description,
    }));

    return res.status(200).json(plans);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/memberships/me
 * Devuelve la membresía activa vigente del usuario autenticado o null si no tiene.
 */
export async function getMyActiveMembership(req, res, next) {
  try {
    const result = await query(
      `SELECT
         um.id,
         um.user_id,
         um.membership_plan_id,
         mp.code AS plan_code,
         um.plan_name_snapshot,
         um.billing_period_snapshot,
         um.amount_paid,
         um.payment_reference,
         um.starts_at,
         um.ends_at,
         um.status
       FROM user_memberships um
       LEFT JOIN membership_plans mp ON mp.id = um.membership_plan_id
       WHERE um.user_id = $1
         AND um.status = 'activa'
         AND um.ends_at > NOW()
       ORDER BY um.ends_at DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(200).json(null);
    }

    return res.status(200).json(formatMembership(result.rows[0]));
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/memberships/subscribe
 * Contrata un plan mensual o anual dentro de una transacción PostgreSQL si el
 * usuario no posee otra membresía activa vigente.
 */
export async function subscribeMembership(req, res, next) {
  try {
    const planCode =
      typeof req.body?.planCode === "string"
        ? req.body.planCode.trim().toLowerCase()
        : "";

    if (!ALLOWED_PLAN_CODES.has(planCode)) {
      throw new AppError(
        400,
        "El campo 'planCode' debe ser 'mensual' o 'anual'.",
        "VALIDATION_PLAN_CODE"
      );
    }

    const userId = req.user.id;

    const activatedMembership = await withTransaction(async (client) => {
      // Bloquea la fila del usuario para impedir contrataciones duplicadas simultáneas
      const userCheck = await client.query(
        "SELECT id FROM users WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (userCheck.rowCount === 0) {
        throw new AppError(401, "El usuario de la sesión no existe.", "AUTH_USER_NOT_FOUND");
      }

      // 1. Buscar el plan activo en membership_plans
      const planResult = await client.query(
        `SELECT id, code, name, billing_period, duration_days, price
         FROM membership_plans
         WHERE code = $1
           AND is_active = TRUE
         LIMIT 1`,
        [planCode]
      );

      if (planResult.rowCount === 0) {
        throw new AppError(
          404,
          "El plan de membresía solicitado no existe o no está activo.",
          "MEMBERSHIP_PLAN_NOT_FOUND"
        );
      }

      // 2. Verificar si el usuario ya cuenta con una membresía vigente
      const activeResult = await client.query(
        `SELECT id, plan_name_snapshot, ends_at
         FROM user_memberships
         WHERE user_id = $1
           AND status = 'activa'
           AND ends_at > NOW()
         ORDER BY ends_at DESC
         LIMIT 1`,
        [userId]
      );

      if (activeResult.rowCount > 0) {
        const active = activeResult.rows[0];
        const dueDate = new Date(active.ends_at).toISOString().slice(0, 10);
        throw new AppError(
          409,
          `Ya cuentas con una membresía activa (${active.plan_name_snapshot}) vigente hasta el ${dueDate}.`,
          "MEMBERSHIP_ALREADY_ACTIVE"
        );
      }

      const plan = planResult.rows[0];
      const paymentReference = generateMembershipReference();

      // 3. Insertar membresía calculando vigencia directamente con el reloj de PostgreSQL
      const insertResult = await client.query(
        `INSERT INTO user_memberships (
           user_id,
           membership_plan_id,
           plan_name_snapshot,
           billing_period_snapshot,
           amount_paid,
           payment_reference,
           starts_at,
           ends_at,
           status
         )
         VALUES (
           $1,
           $2,
           $3,
           $4,
           $5,
           $6,
           NOW(),
           NOW() + ($7::text || ' days')::interval,
           'activa'
         )
         RETURNING
           id,
           user_id,
           membership_plan_id,
           plan_name_snapshot,
           billing_period_snapshot,
           amount_paid,
           payment_reference,
           starts_at,
           ends_at,
           status`,
        [
          userId,
          plan.id,
          plan.name,
          plan.billing_period,
          plan.price,
          paymentReference,
          String(plan.duration_days),
        ]
      );

      return formatMembership(insertResult.rows[0], plan.code);
    });

    return res.status(201).json(activatedMembership);
  } catch (err) {
    return next(err);
  }
}
