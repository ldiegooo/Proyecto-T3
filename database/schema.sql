-- ============================================================================
-- PONYCINE — Esquema Relacional Definitivo (PostgreSQL 17)
-- Unidades 4 y 5: Programación Web (Backend Express + Persistencia Relacional)
-- ============================================================================
-- Este script es idempotente (puede ejecutarse varias veces sin destruir datos)
-- y modela las 7 entidades principales más la vista de historial unificado:
--   1. users                  -> Cuentas de usuarios con hash de contraseña
--   2. genres                 -> Catálogo de géneros locales y mapeo con TMDB
--   3. catalog_items          -> Películas y series (locales y referencias TMDB)
--   4. catalog_item_genres    -> Relación muchos a muchos (M:N) ítem <-> género
--   5. membership_plans       -> Planes de suscripción (mensual y anual)
--   6. purchases              -> Compras individuales simuladas por usuario
--   7. user_memberships       -> Contrataciones/renovaciones de membresías
--   Vista: v_user_purchase_history -> Historial unificado (compras + membresías)
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Tabla: users
-- Almacena las cuentas registradas. Nunca guarda contraseñas en texto plano.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(120) NOT NULL CHECK (LENGTH(BTRIM(full_name)) > 0),
  email         VARCHAR(254) NOT NULL UNIQUE CHECK (LENGTH(BTRIM(email)) > 3),
  password_hash TEXT         NOT NULL CHECK (LENGTH(BTRIM(password_hash)) > 0),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Garantiza unicidad del correo sin distinguir mayúsculas/minúsculas
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email));

-- ----------------------------------------------------------------------------
-- 2. Tabla: genres
-- Catálogo normalizado de géneros con slug amigable e ID oficial de TMDB.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS genres (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(80) NOT NULL UNIQUE CHECK (LENGTH(BTRIM(name)) > 0),
  slug          VARCHAR(80) NOT NULL UNIQUE CHECK (LENGTH(BTRIM(slug)) > 0),
  tmdb_genre_id INTEGER     NULL UNIQUE
);

-- ----------------------------------------------------------------------------
-- 3. Tabla: catalog_items
-- Representa películas y series tanto del catálogo semilla local como aquellas
-- referenciadas desde TMDB al realizar operaciones de negocio (compras, etc.).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalog_items (
  id               SERIAL PRIMARY KEY,
  title            VARCHAR(200)   NOT NULL CHECK (LENGTH(BTRIM(title)) > 0),
  content_type     VARCHAR(20)    NOT NULL CHECK (content_type IN ('pelicula', 'serie')),
  release_year     INTEGER        NOT NULL CHECK (release_year BETWEEN 1888 AND 2100),
  duration_label   VARCHAR(40)    NULL,
  seasons_count    INTEGER        NULL CHECK (seasons_count IS NULL OR seasons_count > 0),
  synopsis         TEXT           NOT NULL,
  is_featured      BOOLEAN        NOT NULL DEFAULT FALSE,
  poster_path      TEXT           NULL,
  backdrop_path    TEXT           NULL,
  color_primary    VARCHAR(20)    NULL,
  color_secondary  VARCHAR(20)    NULL,
  individual_price NUMERIC(10, 2) NOT NULL CHECK (individual_price > 0),
  external_source  VARCHAR(30)    NOT NULL DEFAULT 'local' CHECK (LENGTH(BTRIM(external_source)) > 0),
  external_id      VARCHAR(64)    NULL,
  is_active        BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- Impide duplicar un mismo contenido externo (ej. ('tmdb', 'movie:157336') o ('local', '1'))
CREATE UNIQUE INDEX IF NOT EXISTS uq_catalog_items_external_source_id
  ON catalog_items (external_source, external_id)
  WHERE external_id IS NOT NULL;

-- Índices para acelerar filtrado por tipo, ordenamiento por año y búsqueda por título
CREATE INDEX IF NOT EXISTS idx_catalog_items_content_type
  ON catalog_items (content_type)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_catalog_items_title_lower
  ON catalog_items (LOWER(title));

CREATE INDEX IF NOT EXISTS idx_catalog_items_release_year
  ON catalog_items (release_year DESC);

-- ----------------------------------------------------------------------------
-- 4. Tabla intermedia: catalog_item_genres
-- Resuelve la relación muchos a muchos (M:N) entre títulos y géneros.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalog_item_genres (
  catalog_item_id INTEGER NOT NULL REFERENCES catalog_items(id) ON DELETE CASCADE,
  genre_id        INTEGER NOT NULL REFERENCES genres(id) ON DELETE RESTRICT,
  PRIMARY KEY (catalog_item_id, genre_id)
);

CREATE INDEX IF NOT EXISTS idx_catalog_item_genres_genre_id
  ON catalog_item_genres (genre_id);

-- ----------------------------------------------------------------------------
-- 5. Tabla: membership_plans
-- Define la oferta comercial de membresías (mensual y anual).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS membership_plans (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(30)    NOT NULL UNIQUE CHECK (LENGTH(BTRIM(code)) > 0),
  name           VARCHAR(100)   NOT NULL CHECK (LENGTH(BTRIM(name)) > 0),
  billing_period VARCHAR(20)    NOT NULL CHECK (billing_period IN ('mensual', 'anual')),
  duration_days  INTEGER        NOT NULL CHECK (duration_days > 0),
  price          NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  description    TEXT           NULL,
  is_active      BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. Tabla: purchases
-- Registra compras individuales simuladas conservando un snapshot comercial
-- del título y monto pagado. No almacena datos sensibles de tarjetas.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS purchases (
  id                    SERIAL PRIMARY KEY,
  user_id               INTEGER        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  catalog_item_id       INTEGER        NOT NULL REFERENCES catalog_items(id) ON DELETE RESTRICT,
  item_title_snapshot   VARCHAR(200)   NOT NULL,
  content_type_snapshot VARCHAR(20)    NOT NULL CHECK (content_type_snapshot IN ('pelicula', 'serie')),
  amount_paid           NUMERIC(10, 2) NOT NULL CHECK (amount_paid >= 0),
  payment_reference     VARCHAR(80)    NOT NULL CHECK (LENGTH(BTRIM(payment_reference)) > 0),
  purchased_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- Impide que un mismo usuario compre dos veces el mismo título individualmente
CREATE UNIQUE INDEX IF NOT EXISTS uq_purchases_user_catalog_item
  ON purchases (user_id, catalog_item_id);

-- Optimiza la consulta del historial de compras por usuario
CREATE INDEX IF NOT EXISTS idx_purchases_user_purchased_at
  ON purchases (user_id, purchased_at DESC);

-- ----------------------------------------------------------------------------
-- 7. Tabla: user_memberships
-- Registra contrataciones y renovaciones históricas de membresías por usuario.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_memberships (
  id                      SERIAL PRIMARY KEY,
  user_id                 INTEGER        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  membership_plan_id      INTEGER        NOT NULL REFERENCES membership_plans(id) ON DELETE RESTRICT,
  plan_name_snapshot      VARCHAR(100)   NOT NULL,
  billing_period_snapshot VARCHAR(20)    NOT NULL CHECK (billing_period_snapshot IN ('mensual', 'anual')),
  amount_paid             NUMERIC(10, 2) NOT NULL CHECK (amount_paid >= 0),
  payment_reference       VARCHAR(80)    NOT NULL CHECK (LENGTH(BTRIM(payment_reference)) > 0),
  starts_at               TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  ends_at                 TIMESTAMPTZ    NOT NULL,
  status                  VARCHAR(20)    NOT NULL DEFAULT 'activa'
                            CHECK (status IN ('activa', 'expirada', 'cancelada')),
  created_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_user_memberships_dates CHECK (ends_at > starts_at)
);

-- Índices para verificar vigencia activa y listar historial del usuario
CREATE INDEX IF NOT EXISTS idx_user_memberships_user_status_ends
  ON user_memberships (user_id, status, ends_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_memberships_user_created_at
  ON user_memberships (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- Vista: v_user_purchase_history
-- Consolida en una sola estructura homogénea tanto compras individuales como
-- contrataciones de membresía para el endpoint protegido de historial.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_user_purchase_history AS
SELECT
  'compra_individual'::VARCHAR(30) AS operation_type,
  p.id                             AS operation_id,
  p.user_id                        AS user_id,
  p.item_title_snapshot            AS concept,
  (
    CASE
      WHEN p.content_type_snapshot = 'pelicula' THEN 'Compra individual · Película'
      ELSE 'Compra individual · Serie'
    END
  )::TEXT                          AS detail,
  p.amount_paid                    AS amount_paid,
  p.payment_reference              AS payment_reference,
  p.purchased_at                   AS created_at
FROM purchases p

UNION ALL

SELECT
  'membresia'::VARCHAR(30)         AS operation_type,
  um.id                            AS operation_id,
  um.user_id                       AS user_id,
  um.plan_name_snapshot            AS concept,
  (
    'Suscripción ' || um.billing_period_snapshot ||
    ' · Estado: ' || um.status ||
    ' · Vigencia hasta ' || TO_CHAR(um.ends_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')
  )::TEXT                          AS detail,
  um.amount_paid                   AS amount_paid,
  um.payment_reference             AS payment_reference,
  um.created_at                    AS created_at
FROM user_memberships um;

COMMIT;
