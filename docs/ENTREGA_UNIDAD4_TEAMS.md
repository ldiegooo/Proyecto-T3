# Reporte Técnico de Entrega — Unidad 4 (Parte I)
## Proyecto: PonyCine — Plataforma Web de Exploración, Compra y Suscripción de Películas y Series

---

## 1. Datos de Identificación

- **Asignatura:** Programación Web
- **Evaluación:** Proyecto Final — Parte I (Unidad 4: Programación del lado del servidor y persistencia en base de datos)
- **Nombre del proyecto:** **PonyCine**
- **Integrantes del equipo:**
  - *Juan Diego Guzmán Guzmán — 24120358*
  - *Adrian Alexander Rodriguez Villa — 24120332*
- **Docente:** *Alma Lilia Nuñez Gonzalez*
- **Fecha de entrega:** 06 de Diciembre de 2026

### Resumen del sistema
**PonyCine** evoluciona el explorador de películas y series desarrollado en React hacia una arquitectura cliente-servidor completa. El frontend en **React 18 + Vite 5** (`puerto 5173`) consume una API REST modular construida con **Node.js + Express** (`puerto 3001`) respaldada por **PostgreSQL 17**, incorporando registro e inicio de sesión seguro, catálogo normalizado con relación muchos a muchos de géneros, búsqueda e importación bajo demanda desde **TMDB**, compras individuales simuladas, contratación de membresías mensual/anual e historial financiero aislado por usuario.

---

## 2. Configuración de PostgreSQL y Carga de Esquema + Semilla

### 2.1 Modelo de datos implementado (`database/schema.sql`)
El esquema relacional consta de **7 tablas normalizadas** y **1 vista consolidada**:
1. `users`: cuentas de usuario con correo único insensible a mayúsculas (`LOWER(email)`) y `password_hash`.
2. `genres`: catálogo de géneros con `slug` e identificador `tmdb_genre_id`.
3. `catalog_items`: películas y series locales o importadas desde TMDB con precio individual (`individual_price`), metadatos visuales y restricción única parcial `(external_source, external_id)`.
4. `catalog_item_genres`: tabla intermedia `M:N` entre títulos y géneros.
5. `membership_plans`: oferta comercial oficial (`mensual` por 30 días a `$149.00 MXN` y `anual` por 365 días a `$1,399.00 MXN`).
6. `purchases`: compras individuales simuladas con *snapshots* comerciales, folio `PONY-CMP-...` e índice único `(user_id, catalog_item_id)` que impide compras duplicadas.
7. `user_memberships`: suscripciones contratadas con vigencia (`starts_at`, `ends_at`), estado y folio `PONY-MEM-...`.
8. Vista `v_user_purchase_history`: unifica mediante `UNION ALL` compras individuales y membresías para consulta cronológica por usuario.

> El detalle completo de llaves primarias, foráneas y cardinalidades se documenta en `database/ERD.md`.

### 2.2 Pasos para inicializar la base de datos
1. Crear una base de datos vacía llamada `ponycine` en PostgreSQL 17 (local o en Supabase):
   ```powershell
   psql -U postgres -c "CREATE DATABASE ponycine;"
   ```
2. Ejecutar el esquema relacional idempotente:
   ```powershell
   psql -U postgres -d ponycine -f database/schema.sql
   ```
3. Ejecutar la carga de datos semilla (8 géneros, 20 títulos iniciales y 2 planes de membresía):
   ```powershell
   psql -U postgres -d ponycine -f database/seed.sql
   ```
   *(En Supabase basta pegar y ejecutar `database/schema.sql` seguido de `database/seed.sql` dentro del **SQL Editor**).*

---

## 3. Instalación y Ejecución de Backend y Frontend

### 3.1 Instalación de dependencias
Desde la raíz del proyecto:
```powershell
# Dependencias del cliente React + Vite
npm install

# Dependencias del servidor Express + PostgreSQL + JWT + bcrypt
cd server
npm install
cd ..
```

### 3.2 Variables de entorno del servidor (`server/.env`)
Copiar la plantilla `server/.env.example` hacia `server/.env` y definir los valores locales:
```powershell
Copy-Item server/.env.example server/.env
```

Variables utilizadas por `server/src/config/env.js`:
- `PORT=3001` — Puerto HTTP del backend Express.
- `FRONTEND_URL=http://localhost:5173` — Origen autorizado por la política CORS.
- `DATABASE_URL` — Cadena de conexión a PostgreSQL (agregar `?sslmode=disable` únicamente cuando se conecta a `localhost`; hacia Supabase utiliza TLS verificado).
- `JWT_SECRET` — Clave secreta obligatoria para firmar y verificar tokens de sesión.
- `JWT_EXPIRES_IN=7d` — Tiempo de expiración del token JWT.
- `TMDB_API_KEY` *(opcional)* — Credencial de The Movie Database consumida exclusivamente desde Express.

### 3.3 Puesta en marcha
En dos terminales independientes:

1. **Levantar el Backend (`http://localhost:3001`):**
   ```powershell
   cd server
   npm run dev
   ```
2. **Levantar el Frontend (`http://localhost:5173`):**
   ```powershell
   npm run dev
   ```
   El archivo `vite.config.js` redirige automáticamente `/api` hacia `http://localhost:3001`.

---

## 4. Descripción de las Principales Rutas HTTP de la API REST

### 4.1 Salud y diagnóstico (`/api/health`)
- **`GET /api/health`**: confirma disponibilidad del proceso Express (`200 OK`).
- **`GET /api/health/db`**: verifica conectividad activa con PostgreSQL ejecutando `SELECT NOW()` (`200 OK`, o `503` controlado ante fallo de red/credenciales).

### 4.2 Autenticación y sesión (`/api/auth`)
- **`POST /api/auth/register`**: recibe `{ fullName, email, password }`. Valida longitudes y formato de correo, verifica duplicidad (`409 Conflict`), aplica `bcrypt.hash(password, 10)`, inserta en `users` y responde `201 Created` con `{ token, user }`.
- **`POST /api/auth/login`**: recibe `{ email, password }`. Busca por `LOWER(email)`, valida con `bcrypt.compare` y emite `{ token, user }` (`200 OK` o `401 Unauthorized` con mensaje genérico `"Credenciales inválidas"`).
- **`GET /api/auth/me`** *(requiere `Bearer <token>`)*: consulta en PostgreSQL los datos vigentes del usuario y su membresía activa (`status = 'activa'` y `ends_at > NOW()`), devolviendo `{ user, activeMembership }`.

### 4.3 Catálogo local e integración TMDB (`/api/generos`, `/api/titulos`, `/api/tmdb`)
- **`GET /api/generos`**: devuelve la lista ordenada de géneros (`id`, `name`, `slug`, `tmdb_genre_id`).
- **`GET /api/titulos`**: soporta filtros opcionales `?busqueda=&tipo=&genero=` y agrega mediante `ARRAY_AGG` los géneros de cada título conservando el contrato esperado por React.
- **`GET /api/titulos/:id`**: retorna el detalle del título; si el usuario envía un JWT válido (`optionalAuth`), consulta `purchases` e incluye `comprado: true | false`.
- **`GET /api/tmdb/search?q=<texto>&tipo=<pelicula|serie|todos>`**: consulta la API oficial de TMDB en `es-MX` desde Express, normaliza pósters, sinopsis y precios comerciales (`$49/$79` películas, `$89/$129` series). Si `TMDB_API_KEY` no está configurada responde `503` controlado sin afectar el catálogo local.
- **`POST /api/tmdb/import`** *(requiere `Bearer <token>`)*: consulta el detalle en TMDB y ejecuta un `UPSERT` idempotente en `catalog_items` y `catalog_item_genres`, devolviendo el registro persistido con su `id` local para habilitar compras.

### 4.4 Compras individuales, Membresías e Historial (`/api/purchases`, `/api/memberships`, `/api/history`)
- **`POST /api/purchases`** *(requiere `Bearer <token>`)*: recibe `{ catalogItemId }`. En una transacción SQL bloquea la fila del usuario (`FOR UPDATE`), verifica existencia del título (`404`), impide recompra (`409 Conflict`), toma `individual_price` directamente de la base de datos y genera un recibo con referencia `PONY-CMP-...` (`201 Created`).
- **`GET /api/purchases/my-items`** *(requiere `Bearer <token>`)*: devuelve únicamente los títulos comprados por `req.user.id`.
- **`GET /api/memberships/plans`**: lista los planes activos (`mensual` y `anual`) ordenados por precio.
- **`GET /api/memberships/me` y `POST /api/memberships/subscribe`** *(requieren `Bearer <token>`)*: consultan o contratan una membresía verificando en transacción que el usuario no tenga otra suscripción activa vigente (`409 Conflict` si ya cuenta con una), calculando `ends_at = NOW() + (duration_days || ' days')::interval` en PostgreSQL y emitiendo el folio `PONY-MEM-...`.
- **`GET /api/history`** *(requiere `Bearer <token>`)*: consulta `v_user_purchase_history` filtrando estrictamente `WHERE user_id = $1`, retornando `{ items, summary: { totalOperations, totalSpent } }`.

---

## 5. Resumen de Medidas de Seguridad Aplicadas

1. **Validación de entradas en el servidor:** todos los controladores validan tipos de datos, longitudes máximas, formatos de correo y dominios permitidos (`pelicula`/`serie`, `mensual`/`anual`) antes de tocar la base de datos, rechazando entradas malformadas con `HTTP 400` y limitando el cuerpo JSON a `100kb`.
2. **Prevención de Inyección SQL:** el 100 % de las consultas en `server/src/` utiliza parámetros posicionales (`$1`, `$2`, ...) a través del módulo centralizado `server/src/config/db.js`.
3. **Almacenamiento seguro de contraseñas (`bcrypt`):** nunca se guardan ni devuelven contraseñas en texto plano; se almacena únicamente el hash generado con `bcrypt` (factor de costo `10`) y en login se responde con mensaje uniforme ante fallos para evitar enumeración de cuentas.
4. **Autenticación JWT y aislamiento estricto por usuario:** las rutas privadas exigen un token firmado verificado con `env.jwtSecret` en `requireAuth`. Toda lectura o escritura sobre compras, membresías e historial toma la identidad exclusivamente desde `req.user.id` (nunca desde parámetros manipulables por el cliente), garantizando que ningún usuario pueda ver ni alterar operaciones ajenas.
5. **Integridad transaccional y comercial:** las compras y suscripciones se ejecutan dentro de transacciones `BEGIN` / `COMMIT` / `ROLLBACK` (`withTransaction`), leyendo precios vigentes en servidor y registrando únicamente referencias simuladas (`PONY-CMP-...`, `PONY-MEM-...`) sin almacenar datos sensibles de tarjetas.
6. **Resguardo de credenciales y CORS:** los archivos `.env` están excluidos en `.gitignore`, el manejador global `errorHandler` evita filtrar *stacktraces* o cadenas de conexión en respuestas HTTP, `x-powered-by` está deshabilitado y CORS acepta únicamente peticiones provenientes de `FRONTEND_URL`.
