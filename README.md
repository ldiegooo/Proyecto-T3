# PonyCine – Explorador de películas y series

Proyecto T3 (Programación del lado del cliente – Manejo de Frameworks).

## Tecnología seleccionada

- **React 18** con **Vite** como herramienta de desarrollo.
- **Node.js y Express** para la API HTTP del catálogo.
- **PostgreSQL** con el driver `pg`; el esquema relacional está en `database/schema.sql`.
- Estilos con CSS plano: cuadrícula adaptable con CSS Grid y paleta azul (#1E3A8A, #3B82F6, #60A5FA, #EFF6FF) definida con variables CSS en `:root` (`src/index.css`).
- Pósters: imágenes en `public/posters/` (ver `public/posters/LEEME.txt` para los nombres de archivo).
- El catálogo y sus géneros se consultan desde PostgreSQL; `database/seed.sql` carga los 20 títulos iniciales.

## Instalación y ejecución

Requisitos: Node.js 18 o superior; Docker Compose solo para usar PostgreSQL local.

```bash
npm install
```

```powershell
Copy-Item .env.example .env
```

Para usar PostgreSQL local, en `.env` cambia `POSTGRES_PASSWORD` y conserva la misma contraseña en `DATABASE_URL`. Después inicia la base y crea las tablas y datos iniciales:

```bash
docker compose up -d db
npm run db:schema
npm run db:seed
```

### Compartir PostgreSQL con el equipo

Para que ambos integrantes usen los mismos datos, creen una instancia PostgreSQL alojada a la que ambos tengan acceso. En el `.env` local de cada integrante, configuren `DATABASE_URL` con la URL privada proporcionada por el servicio. No suban esa URL ni el archivo `.env` a Git. Uno de los integrantes ejecuta `npm run db:schema` y `npm run db:seed` contra esa instancia; el seed es idempotente y se puede volver a ejecutar sin duplicar los títulos iniciales. Para una instancia alojada no es necesario iniciar `docker compose`.

Inicia el backend y el frontend en terminales separadas:

```bash
npm run server
```

```bash
npm run dev
```

La interfaz estará en la dirección que muestra Vite (normalmente http://localhost:5173); Vite reenvía `/api` al servidor Express en `http://localhost:3000`. `GET /api/health` informa si PostgreSQL está conectado.

El esquema está en `database/schema.sql`. Modela títulos y géneros, usuarios y favoritos, planes mensuales/anuales, compras con sus artículos y suscripciones. Las rutas del catálogo consultan la base de datos mediante consultas parametrizadas.

### Rutas de la API

| Método y ruta | Función |
|---|---|
| `GET /api/health` | Comprueba que el servidor esté activo. |
| `GET /api/titulos` | Consulta el catálogo; admite `busqueda`, `tipo` y `genero` como filtros opcionales. |
| `GET /api/titulos/:id` | Consulta el detalle de un título. |
| `GET /api/generos` | Devuelve los géneros disponibles. |

## Componentes

| Componente | Función |
|---|---|
| `App` | Componente raíz. Guarda el estado (búsqueda, tipo, género, orden, título seleccionado y favoritos) y calcula las listas filtradas. |
| `Header` | Encabezado con el nombre de la aplicación. |
| `SearchBar` | Input controlado para buscar por título. |
| `FilterBar` | Botones para filtrar por tipo (todas / películas / series / favoritos con contador), selector de género y selector de orden. |
| `Hero` | Título destacado arriba del catálogo, con acceso al detalle y a favoritos. Solo se muestra sin búsqueda ni filtros. |
| `Poster` | Muestra la imagen del póster; si no existe o falla, un degradado con el título. |
| `MovieGrid` | Cuadrícula que recorre la lista y muestra un mensaje si no hay resultados. |
| `MovieCard` | Tarjeta con póster, título y género. Abre el detalle al hacer clic y tiene botón de favorito (corazón). |
| `MovieDetail` | Ventana modal con sinopsis, año y duración o temporadas. Se cierra con ✕, Escape o clic fuera. |

## Conceptos de React utilizados

- **Componentes y props:** `App` pasa datos y funciones a sus hijos.
- **Estado (`useState`):** `busqueda`, `tipo`, `genero`, `orden`, `seleccionado` y `favoritos` (arreglo de ids).
- **Efectos (`useEffect`):** guarda los favoritos en `localStorage` y maneja la tecla Escape en el modal.
- **Renderizado condicional:** muestra el modal solo si hay un título seleccionado.
- **Eventos:** `onChange` en el input y el selector, `onClick` en los botones.
- **Renderizado dinámico:** `.filter()`, `.sort()` y `.map()` con `key` para filtrar, ordenar y listar tarjetas.

## Avance actual

- [x] Catálogo de 20 títulos consultado desde PostgreSQL
- [x] Tarjetas con imagen, título y género
- [x] Búsqueda por título
- [x] Filtros por tipo y género
- [x] Detalle al seleccionar una tarjeta
- [x] Marcar y desmarcar favoritos (se conservan al recargar)
- [x] Sección de favoritos
- [x] Ordenar por año o por título
- [x] Título destacado
- [x] Diseño adaptable a celular
- [ ] Pósters reales (agregar imágenes en `public/posters/`)
- [ ] Pruebas finales en distintos dispositivos
