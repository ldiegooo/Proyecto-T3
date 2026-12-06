# PonyCine — Explorador y Plataforma de Películas y Series

Aplicación web *full-stack* desarrollada para la materia de **Programación Web (Unidades 3, 4 y 5)**. Combina un catálogo interactivo en **React 18 + Vite 5** con un backend modular **Node.js + Express**, persistencia relacional en **PostgreSQL 17**, autenticación segura con **JWT + bcrypt**, compras individuales simuladas, suscripción de membresías (mensual y anual), historial unificado por cuenta e integración opcional con **The Movie Database (TMDB)**.

---

## 1. Arquitectura Tecnológica

| Capa | Tecnologías principales | Rol en PonyCine |
| :--- | :--- | :--- |
| **Frontend (`src/`)** | React 18, Vite 5, CSS Grid + Variables CSS, `fetch()` nativo | Interfaz azul marino responsiva: Hero destacado, búsqueda, filtros, ordenamiento, favoritos, modales de autenticación, compra individual, membresías, historial y búsqueda extendida en TMDB. |
| **Backend (`server/`)** | Node.js (ES Modules), Express 4, `pg`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv` | API REST en `http://localhost:3001` con validación en servidor, middlewares JWT (`requireAuth` / `optionalAuth`), transacciones SQL (`BEGIN`/`COMMIT`/`ROLLBACK`) e intermediación segura hacia TMDB. |
| **Base de datos (`database/`)** | PostgreSQL 17 | Esquema normalizado de 7 tablas (`users`, `genres`, `catalog_items`, `catalog_item_genres`, `membership_plans`, `purchases`, `user_memberships`) y la vista `v_user_purchase_history`. |

---

## 2. Estructura del Repositorio

```text
PonyCine/
├── database/
│   ├── ERD.md                     # Diagrama Entidad-Relación y reglas de integridad
│   ├── schema.sql                 # DDL idempotente (7 tablas, índices y vista unificada)
│   └── seed.sql                   # Carga inicial: 8 géneros, 20 títulos y 2 planes de membresía
├── docs/
│   └── ENTREGA_UNIDAD4_TEAMS.md   # Documento ejecutivo de entrega para Teams (Unidad 4)
├── public/
│   ├── logo.png                   # Logotipo oficial de PonyCine
│   └── posters/                   # Pósters locales de los 20 títulos semilla
├── server/                        # Backend Node.js + Express (puerto 3001)
│   ├── certs/                     # Certificados raíz CA opcionales (ej. Supabase TLS)
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js              # Pool PostgreSQL (pg), verificación SSL y withTransaction()
│   │   │   └── env.js             # Carga y validación de variables de entorno
│   │   ├── controllers/           # Lógica de negocio (auth, catalog, tmdb, purchases, memberships, history)
│   │   ├── middlewares/           # auth.middleware.js (JWT) y error.middleware.js
│   │   ├── routes/                # Definición modular de endpoints Express
│   │   ├── services/              # tmdb.service.js (consumo e importación desde TMDB)
│   │   ├── app.js                 # Configuración de Express, CORS y montaje de rutas
│   │   └── index.js               # Punto de entrada HTTP y cierre limpio del pool
│   ├── .env.example               # Plantilla de variables de entorno del servidor
│   └── package.json               # Dependencias exclusivas del backend
├── src/                           # Frontend React + Vite (puerto 5173)
│   ├── components/                # Header, Hero, SearchBar, FilterBar, MovieGrid, MovieCard,
│   │                              # Poster, MovieDetail, AuthModal, MembershipModal, HistoryModal
│   ├── services/
│   │   └── api.js                 # Cliente HTTP con fetch() e inyección automática de Bearer JWT
│   ├── utils/                     # formato.js (duración, moneda MXN, fechas) y orden.js
│   ├── App.jsx                    # Estado raíz e integración de flujos de usuario
│   ├── index.css                  # Paleta azul marino (--fondo, --superficie, --acento) y diseño responsivo
│   └── main.jsx                   # Montaje de React 18
├── compose.yaml                   # Contenedor opcional de PostgreSQL 17 para entorno local
├── package.json                   # Scripts y dependencias exclusivas del frontend
└── vite.config.js                 # Configuración de Vite y proxy /api -> http://localhost:3001
```

---

## 3. Requisitos Previos e Instalación

- **Node.js** `18.x` o superior (incluye `npm`).
- **PostgreSQL 17** (instalación local, contenedor Docker mediante `compose.yaml`, o instancia remota en Supabase).

### Paso 1: Instalar dependencias del frontend (raíz)
```powershell
npm install
```

### Paso 2: Instalar dependencias del backend (`server/`)
```powershell
cd server
npm install
cd ..
```

---

## 4. Configuración de Variables de Entorno

Crea el archivo `server/.env` copiando la plantilla `server/.env.example` (**nunca subas `server/.env` a Git**):

```powershell
Copy-Item server/.env.example server/.env
```

Edita `server/.env` con tus valores locales:

```env
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:5173

# Opción A: PostgreSQL local (con ?sslmode=disable en loopback)
DATABASE_URL=postgresql://postgres:TU_PASSWORD@localhost:5432/ponycine?sslmode=disable

# Opción B: PostgreSQL en Supabase (TLS activo)
# DATABASE_URL=postgresql://USER:PASSWORD@HOST.pooler.supabase.com:6543/postgres
DATABASE_SSL_CA_PATH=

# Secreto obligatorio para firmar tokens JWT (usa una cadena aleatoria larga)
JWT_SECRET=reemplaza_con_un_secreto_aleatorio_seguro_de_al_menos_32_bytes
JWT_EXPIRES_IN=7d

# Opcional: API Key v3 o Read Access Token v4 de The Movie Database (TMDB)
TMDB_API_KEY=
TMDB_BASE_URL=https://api.themoviedb.org/3
```

---

## 5. Configuración y Carga de PostgreSQL

Ambos scripts SQL son **idempotentes** (pueden ejecutarse más de una vez sin duplicar datos ni romper tablas).

### Opción A — PostgreSQL instalado localmente (`psql`)
```powershell
# 1. Crear la base de datos (si aún no existe)
psql -U postgres -c "CREATE DATABASE ponycine;"

# 2. Crear tablas, restricciones, índices y la vista de historial
psql -U postgres -d ponycine -f database/schema.sql

# 3. Cargar los 8 géneros, 20 títulos iniciales y 2 planes de membresía
psql -U postgres -d ponycine -f database/seed.sql
```

### Opción B — PostgreSQL con Docker Compose
```powershell
Copy-Item .env.example .env
# Define POSTGRES_PASSWORD en .env y levanta el contenedor:
docker compose up -d db

Get-Content database/schema.sql | docker exec -i ponycine-db-1 psql -U ponycine -d ponycine
Get-Content database/seed.sql   | docker exec -i ponycine-db-1 psql -U ponycine -d ponycine
```

### Opción C — Supabase (Base de datos compartida en la nube)
1. Abre **SQL Editor** en tu proyecto de Supabase.
2. Pega y ejecuta el contenido completo de `database/schema.sql`.
3. Pega y ejecuta el contenido completo de `database/seed.sql`.
4. Copia la cadena de conexión en `DATABASE_URL` dentro de `server/.env`.

---

## 6. Ejecución en Desarrollo

Abre **dos terminales** en paralelo:

### Terminal 1 — Backend Express (`http://localhost:3001`)
```powershell
cd server
npm run dev
```

### Terminal 2 — Frontend React + Vite (`http://localhost:5173`)
```powershell
npm run dev
```

Abre `http://localhost:5173` en el navegador. El servidor de desarrollo de Vite redirige automáticamente todas las peticiones `/api/*` hacia `http://localhost:3001`.

Para generar la compilación optimizada de producción del frontend:
```powershell
npm run build
```

---

## 7. Referencia Completa de Rutas HTTP (API REST)

| Módulo | Método | Endpoint | Auth (`Bearer`) | Descripción | Códigos HTTP |
| :--- | :---: | :--- | :---: | :--- | :--- |
| **Salud** | `GET` | `/api/health` | No | Verifica estado activo del servicio Express y entorno de ejecución. | `200` |
| **Salud** | `GET` | `/api/health/db` | No | Ejecuta consulta real `SELECT NOW()` contra PostgreSQL para confirmar conexión. | `200`, `503` |
| **Auth** | `POST` | `/api/auth/register` | No | Valida datos, normaliza correo, hashea contraseña con `bcrypt` y emite JWT. | `201`, `400`, `409` |
| **Auth** | `POST` | `/api/auth/login` | No | Verifica credenciales con `bcrypt.compare` y devuelve `{ token, user }`. | `200`, `400`, `401` |
| **Auth** | `GET` | `/api/auth/me` | **Sí** | Obtiene el perfil vigente del usuario autenticado y su `activeMembership`. | `200`, `401` |
| **Catálogo** | `GET` | `/api/generos` | No | Lista los géneros normalizados (`id`, `name`, `slug`, `tmdb_genre_id`) ordenados por nombre. | `200` |
| **Catálogo** | `GET` | `/api/titulos` | Opcional | Lista títulos activos con géneros M:N agregados y filtros `busqueda`, `tipo`, `genero`. | `200`, `400` |
| **Catálogo** | `GET` | `/api/titulos/:id` | Opcional | Devuelve detalle del título; si hay JWT válido incluye `comprado: true/false`. | `200`, `400`, `404` |
| **TMDB** | `GET` | `/api/tmdb/search` | No | Busca en TMDB (`?q=...&tipo=...` en `es-MX`) desde Express sin exponer la API Key. | `200`, `400`, `502`, `503` |
| **TMDB** | `POST` | `/api/tmdb/import` | **Sí** | Importa con `UPSERT` idempotente un título de TMDB hacia `catalog_items` y `catalog_item_genres`. | `200`, `201`, `400`, `401`, `404`, `503` |
| **Compras** | `POST` | `/api/purchases` | **Sí** | Registra compra individual simulada en transacción SQL generando folio `PONY-CMP-...`. | `201`, `400`, `401`, `404`, `409` |
| **Compras** | `GET` | `/api/purchases/my-items` | **Sí** | Lista los títulos adquiridos exclusivamente por `req.user.id`. | `200`, `401` |
| **Membresías** | `GET` | `/api/memberships/plans` | No | Lista planes activos ordenados por precio (`mensual` $149 y `anual` $1,399 MXN). | `200` |
| **Membresías** | `GET` | `/api/memberships/me` | **Sí** | Devuelve la membresía activa vigente (`ends_at > NOW()`) del usuario o `null`. | `200`, `401` |
| **Membresías** | `POST` | `/api/memberships/subscribe` | **Sí** | Activa un plan en transacción SQL verificando no duplicar vigencia y generando folio `PONY-MEM-...`. | `201`, `400`, `401`, `404`, `409` |
| **Historial** | `GET` | `/api/history` | **Sí** | Consulta `v_user_purchase_history` por `req.user.id` devolviendo operaciones y resumen financiero. | `200`, `401` |

---

## 8. Seguridad y Buenas Prácticas Implementadas

- **Consultas SQL 100 % parametrizadas (`$1`, `$2`, ...)** mediante `pg` para prevenir inyección SQL.
- **Contraseñas protegidas con `bcrypt`** (10 rondas de *salt*); jamás se almacena ni retorna texto plano.
- **Autenticación sin estado con JWT (`HS256`)** verificada en el middleware `requireAuth` y aislamiento estricto por `req.user.id` en compras, membresías e historial.
- **Precios calculados en servidor:** los montos de compra y suscripción se leen directamente desde PostgreSQL dentro de transacciones atómicas (`FOR UPDATE`), nunca desde el cuerpo enviado por el cliente.
- **Protección de secretos y CORS:** `server/.env` excluido en `.gitignore`, `TMDB_API_KEY` consumida únicamente desde Express y política CORS restringida a `FRONTEND_URL`.
