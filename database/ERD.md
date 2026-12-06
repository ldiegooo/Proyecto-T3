# Modelo Entidad-Relación (ERD) — PonyCine

Documento técnico de diseño de base de datos relacional en **PostgreSQL 17** para el proyecto final de Programación Web (Unidades 4 y 5).

---

## 1. Diagrama Entidad-Relación (Mermaid)

```mermaid
erDiagram
    users ||--o{ purchases : "realiza"
    users ||--o{ user_memberships : "contrata"
    catalog_items ||--o{ purchases : "se adquiere en"
    catalog_items ||--o{ catalog_item_genres : "clasificado en"
    genres ||--o{ catalog_item_genres : "agrupa"
    membership_plans ||--o{ user_memberships : "define condiciones de"

    users {
        serial id PK
        varchar full_name
        varchar email UK
        text password_hash
        timestamptz created_at
        timestamptz updated_at
    }

    genres {
        serial id PK
        varchar name UK
        varchar slug UK
        integer tmdb_genre_id UK
    }

    catalog_items {
        serial id PK
        varchar title
        varchar content_type
        integer release_year
        varchar duration_label
        integer seasons_count
        text synopsis
        boolean is_featured
        text poster_path
        text backdrop_path
        varchar color_primary
        varchar color_secondary
        numeric individual_price
        varchar external_source
        varchar external_id
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    catalog_item_genres {
        integer catalog_item_id PK, FK
        integer genre_id PK, FK
    }

    membership_plans {
        serial id PK
        varchar code UK
        varchar name
        varchar billing_period
        integer duration_days
        numeric price
        text description
        boolean is_active
        timestamptz created_at
    }

    purchases {
        serial id PK
        integer user_id FK
        integer catalog_item_id FK
        varchar item_title_snapshot
        varchar content_type_snapshot
        numeric amount_paid
        varchar payment_reference
        timestamptz purchased_at
    }

    user_memberships {
        serial id PK
        integer user_id FK
        integer membership_plan_id FK
        varchar plan_name_snapshot
        varchar billing_period_snapshot
        numeric amount_paid
        varchar payment_reference
        timestamptz starts_at
        timestamptz ends_at
        varchar status
        timestamptz created_at
    }
```

---

## 2. Descripción de Tablas y Reglas de Integridad

### 2.1 `users`
Almacena las cuentas de los usuarios registrados en PonyCine.
- **Clave primaria (`PK`):** `id` (`SERIAL`).
- **Restricciones clave:**
  - `email` único (`UNIQUE`) más índice único funcional `idx_users_email_lower` sobre `LOWER(email)` para impedir registros duplicados con distinta capitalización.
  - `password_hash` obligatorio (`NOT NULL`); nunca se almacena la contraseña en texto plano.

### 2.2 `genres`
Catálogo normalizado de géneros cinematográficos y televisivos, preparado tanto para el catálogo local como para sincronización con **TMDB**.
- **Clave primaria (`PK`):** `id` (`SERIAL`).
- **Restricciones clave:**
  - `name` y `slug` únicos (`UNIQUE NOT NULL`).
  - `tmdb_genre_id` (`INTEGER UNIQUE NULL`), mapeado a los identificadores oficiales de TMDB (`28` Acción, `16` Animación, `878` Ciencia ficción, `35` Comedia, `18` Drama, `14` Fantasía, `9648` Misterio, `27` Terror).

### 2.3 `catalog_items`
Almacena las películas y series disponibles localmente, así como referencias persistidas bajo demanda provenientes de TMDB sin necesidad de clonar todo su catálogo externo.
- **Clave primaria (`PK`):** `id` (`SERIAL`).
- **Restricciones clave:**
  - `content_type CHECK (content_type IN ('pelicula', 'serie'))`.
  - `individual_price NUMERIC(10,2) CHECK (individual_price > 0)`.
  - Índice único parcial compuesto `uq_catalog_items_external_source_id` sobre `(external_source, external_id) WHERE external_id IS NOT NULL` para evitar duplicar elementos importados de una misma fuente externa (`'local'` o `'tmdb'`).
  - Conserva las propiedades visuales de PonyCine (`duration_label`, `seasons_count`, `poster_path`, `color_primary`, `color_secondary`, `is_featured`).

### 2.4 `catalog_item_genres`
Tabla puente que implementa la relación **muchos a muchos (`M:N`)** entre contenidos y géneros (necesaria porque en TMDB un mismo título suele pertenecer a varios géneros).
- **Clave primaria compuesta (`PK`):** `(catalog_item_id, genre_id)`.
- **Claves foráneas (`FK`):**
  - `catalog_item_id` → `catalog_items(id) ON DELETE CASCADE`.
  - `genre_id` → `genres(id) ON DELETE RESTRICT`.

### 2.5 `membership_plans`
Catálogo oficial de planes de suscripción administrados en base de datos.
- **Clave primaria (`PK`):** `id` (`SERIAL`).
- **Restricciones clave:**
  - `code` único (`'mensual'`, `'anual'`).
  - `billing_period CHECK (billing_period IN ('mensual', 'anual'))`.
  - `duration_days > 0` (`30` días para mensual, `365` días para anual) y `price > 0` (`$149.00` y `$1,399.00` MXN iniciales).

### 2.6 `purchases`
Registra las compras individuales simuladas realizadas por cada usuario.
- **Clave primaria (`PK`):** `id` (`SERIAL`).
- **Claves foráneas (`FK`):**
  - `user_id` → `users(id) ON DELETE RESTRICT`.
  - `catalog_item_id` → `catalog_items(id) ON DELETE RESTRICT`.
- **Restricciones e integridad comercial:**
  - Índice único `uq_purchases_user_catalog_item` sobre `(user_id, catalog_item_id)` que impide que un mismo usuario pague dos veces por el mismo título.
  - Conserva `item_title_snapshot`, `content_type_snapshot` y `amount_paid` para inmutabilidad histórica del recibo aunque el catálogo cambie después.
  - `payment_reference` guarda únicamente una referencia/folio de pago simulado (nunca números de tarjeta ni CVV).

### 2.7 `user_memberships`
Historial de suscripciones mensuales y anuales contratadas o renovadas por cada usuario.
- **Clave primaria (`PK`):** `id` (`SERIAL`).
- **Claves foráneas (`FK`):**
  - `user_id` → `users(id) ON DELETE RESTRICT`.
  - `membership_plan_id` → `membership_plans(id) ON DELETE RESTRICT`.
- **Restricciones clave:**
  - `status CHECK (status IN ('activa', 'expirada', 'cancelada'))`.
  - `chk_user_memberships_dates CHECK (ends_at > starts_at)`.
  - Conserva `plan_name_snapshot`, `billing_period_snapshot` y `amount_paid`, permitiendo múltiples registros históricos de renovación por usuario sin sobrescribir contrataciones previas.

---

## 3. Resumen de Relaciones y Cardinalidades

| Tabla Origen | Tabla Destino | Cardinalidad | Clave Foránea y Regla `ON DELETE` | Explicación de Negocio |
| :--- | :--- | :---: | :--- | :--- |
| `users` | `purchases` | `1 : N` | `purchases.user_id -> users.id` (`RESTRICT`) | Un usuario puede realizar cero o muchas compras individuales; no se borra un usuario con historial financiero. |
| `catalog_items` | `purchases` | `1 : N` | `purchases.catalog_item_id -> catalog_items.id` (`RESTRICT`) | Un título puede ser comprado por muchos usuarios (máximo una vez por usuario). |
| `users` | `user_memberships` | `1 : N` | `user_memberships.user_id -> users.id` (`RESTRICT`) | Un usuario puede contratar y renovar múltiples membresías a lo largo del tiempo. |
| `membership_plans` | `user_memberships` | `1 : N` | `user_memberships.membership_plan_id -> membership_plans.id` (`RESTRICT`) | Un plan comercial respalda muchas suscripciones de usuarios. |
| `catalog_items` | `catalog_item_genres` | `1 : N` | `catalog_item_id -> catalog_items.id` (`CASCADE`) | Si se elimina un ítem de catálogo sin compras asociadas, se limpian sus vínculos de género. |
| `genres` | `catalog_item_genres` | `1 : N` | `genre_id -> genres.id` (`RESTRICT`) | Impide borrar un género mientras esté asignado a títulos del catálogo (`M : N` total entre títulos y géneros). |

---

## 4. Vista de Historial Unificado (`v_user_purchase_history`)

La vista `v_user_purchase_history` combina mediante `UNION ALL` los registros de `purchases` (`operation_type = 'compra_individual'`) y `user_memberships` (`operation_type = 'membresia'`), exponiendo las columnas homogéneas:

- `operation_type`: `'compra_individual'` o `'membresia'`.
- `operation_id`: ID original de la operación en su tabla respectiva.
- `user_id`: Propietario del movimiento (usado por Express para filtrar estrictamente por el usuario autenticado).
- `concept`: Nombre de la película/serie o del plan contratado (*snapshot*).
- `detail`: Resumen legible del tipo de compra o periodo/estado/vigencia de la suscripción.
- `amount_paid`: Importe pagado (`NUMERIC(10,2)`).
- `payment_reference`: Folio o referencia simulada de la transacción.
- `created_at`: Fecha y hora del movimiento (`TIMESTAMPTZ`).
