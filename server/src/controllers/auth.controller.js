import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { query } from "../config/db.js";
import { env } from "../config/env.js";
import { AppError } from "../middlewares/error.middleware.js";

const BCRYPT_SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Da formato uniforme a los datos públicos del usuario (nunca expone password_hash).
 */
function formatUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    createdAt: row.created_at,
  };
}

/**
 * Firma un JWT con los datos esenciales de identidad del usuario.
 */
function signAuthToken(userRow) {
  return jwt.sign(
    {
      sub: userRow.id,
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * POST /api/auth/register
 * Registra una nueva cuenta de usuario, hashea su contraseña y emite un JWT.
 */
export async function register(req, res, next) {
  try {
    const rawFullName =
      typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
    const rawEmail =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawPassword =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (rawFullName.length < 2 || rawFullName.length > 120) {
      throw new AppError(
        400,
        "El nombre completo debe tener entre 2 y 120 caracteres.",
        "VALIDATION_FULLNAME"
      );
    }

    if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
      throw new AppError(
        400,
        "Ingresa un correo electrónico con formato válido.",
        "VALIDATION_EMAIL"
      );
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      throw new AppError(
        400,
        "La contraseña debe tener al menos 6 caracteres.",
        "VALIDATION_PASSWORD"
      );
    }

    // Verificar duplicidad de correo antes de insertar
    const existing = await query(
      "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
      [rawEmail]
    );

    if (existing.rowCount > 0) {
      throw new AppError(
        409,
        "Ya existe una cuenta registrada con este correo electrónico.",
        "AUTH_EMAIL_TAKEN"
      );
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_SALT_ROUNDS);

    let insertResult;
    try {
      insertResult = await query(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, full_name, email, created_at`,
        [rawFullName, rawEmail, passwordHash]
      );
    } catch (dbErr) {
      // Manejo de condición de carrera ante índice único idx_users_email_lower
      if (dbErr?.code === "23505") {
        throw new AppError(
          409,
          "Ya existe una cuenta registrada con este correo electrónico.",
          "AUTH_EMAIL_TAKEN"
        );
      }
      throw dbErr;
    }

    const createdUser = insertResult.rows[0];
    const token = signAuthToken(createdUser);

    return res.status(201).json({
      token,
      user: formatUser(createdUser),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Autentica credenciales contra PostgreSQL y devuelve un JWT.
 */
export async function login(req, res, next) {
  try {
    const rawEmail =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawPassword =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!rawEmail || !rawPassword) {
      throw new AppError(
        400,
        "Debes proporcionar correo electrónico y contraseña.",
        "VALIDATION_LOGIN_REQUIRED"
      );
    }

    const userResult = await query(
      `SELECT id, full_name, email, password_hash, created_at
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [rawEmail]
    );

    if (userResult.rowCount === 0) {
      throw new AppError(401, "Credenciales inválidas", "AUTH_INVALID_CREDENTIALS");
    }

    const userRow = userResult.rows[0];
    const passwordMatches = await bcrypt.compare(rawPassword, userRow.password_hash);

    if (!passwordMatches) {
      throw new AppError(401, "Credenciales inválidas", "AUTH_INVALID_CREDENTIALS");
    }

    const token = signAuthToken(userRow);

    return res.status(200).json({
      token,
      user: formatUser(userRow),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Devuelve el perfil actual del usuario autenticado y su membresía vigente (si existe).
 */
export async function getMe(req, res, next) {
  try {
    const userResult = await query(
      `SELECT id, full_name, email, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [req.user.id]
    );

    if (userResult.rowCount === 0) {
      throw new AppError(401, "El usuario de la sesión ya no existe.", "AUTH_USER_NOT_FOUND");
    }

    const membershipResult = await query(
      `SELECT
         um.id,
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

    const activeRow = membershipResult.rows[0];
    const activeMembership = activeRow
      ? {
          id: activeRow.id,
          planId: activeRow.membership_plan_id,
          planCode: activeRow.plan_code,
          planName: activeRow.plan_name_snapshot,
          billingPeriod: activeRow.billing_period_snapshot,
          amountPaid: Number.parseFloat(activeRow.amount_paid),
          paymentReference: activeRow.payment_reference,
          startsAt: activeRow.starts_at,
          endsAt: activeRow.ends_at,
          status: activeRow.status,
        }
      : null;

    return res.status(200).json({
      user: formatUser(userResult.rows[0]),
      activeMembership,
    });
  } catch (err) {
    return next(err);
  }
}
