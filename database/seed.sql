-- ============================================================================
-- PONYCINE — Datos Semilla Iniciales (PostgreSQL 17)
-- ============================================================================
-- Carga idempotente de:
--   1. Los 8 géneros originales mapeados a sus IDs oficiales en TMDB.
--   2. Los 20 títulos originales de PonyCine (conservando IDs, pósters,
--      sinopsis, duraciones, temporadas y degradados de color) + precios
--      individuales de referencia:
--        * Película de catálogo (< 2024):  $49.00 MXN
--        * Película de estreno  (>= 2024): $79.00 MXN
--        * Serie de catálogo    (< 2024):  $89.00 MXN
--        * Serie reciente       (>= 2024): $129.00 MXN
--   3. Vínculos muchos a muchos en catalog_item_genres.
--   4. Los 2 planes de membresía oficiales: Mensual ($149) y Anual ($1,399).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Géneros con slug e identificador oficial de TMDB
-- ----------------------------------------------------------------------------
INSERT INTO genres (name, slug, tmdb_genre_id)
VALUES
  ('Acción',          'accion',          28),
  ('Animación',       'animacion',       16),
  ('Ciencia ficción', 'ciencia-ficcion', 878),
  ('Comedia',         'comedia',         35),
  ('Drama',           'drama',           18),
  ('Fantasía',        'fantasia',        14),
  ('Misterio',        'misterio',        9648),
  ('Terror',          'terror',          27)
ON CONFLICT (name) DO UPDATE SET
  slug          = EXCLUDED.slug,
  tmdb_genre_id = EXCLUDED.tmdb_genre_id;

-- ----------------------------------------------------------------------------
-- 2. Los 20 títulos originales del catálogo local de PonyCine
-- Se preservan sus IDs originales (1..27) para mantener compatibilidad total.
-- ----------------------------------------------------------------------------
INSERT INTO catalog_items (
  id,
  title,
  content_type,
  release_year,
  duration_label,
  seasons_count,
  synopsis,
  is_featured,
  poster_path,
  backdrop_path,
  color_primary,
  color_secondary,
  individual_price,
  external_source,
  external_id,
  is_active
)
VALUES
  (1,  'Interstellar',            'pelicula', 2014, '169 min', NULL, 'Un grupo de astronautas viaja a través de un agujero de gusano en busca de un nuevo hogar para la humanidad.', TRUE,  'posters/interstellar.jpeg',           NULL, '#1e3a8a', '#60a5fa', 49.00,  'local', '1',  TRUE),
  (2,  'Coco',                    'pelicula', 2017, '105 min', NULL, 'Un niño que sueña con ser músico llega a la Tierra de los Muertos para descubrir la historia de su familia.', FALSE, 'posters/coco.jpeg',                   NULL, '#312e81', '#818cf8', 49.00,  'local', '2',  TRUE),
  (3,  'Stranger Things',         'serie',    2016, NULL,      5,    'Un grupo de amigos enfrenta fuerzas sobrenaturales y experimentos secretos en un pequeño pueblo de los años 80.', FALSE, 'posters/stranger_things.jpeg',        NULL, '#0f172a', '#3b82f6', 89.00,  'local', '3',  TRUE),
  (5,  'Breaking Bad',            'serie',    2008, NULL,      5,    'Un profesor de química con una enfermedad grave se adentra en el mundo del narcotráfico para asegurar el futuro de su familia.', FALSE, 'posters/breaking_bad.jpeg',           NULL, '#1e3a8a', '#38bdf8', 89.00,  'local', '5',  TRUE),
  (6,  'Toy Story',               'pelicula', 1995, '81 min',  NULL, 'Los juguetes de un niño cobran vida cuando nadie los ve, y una rivalidad entre dos de ellos desencadena una gran aventura.', FALSE, 'posters/toy_story.jpeg',              NULL, '#0369a1', '#7dd3fc', 49.00,  'local', '6',  TRUE),
  (8,  'The Office',              'serie',    2005, NULL,      9,    'Un falso documental sobre el día a día de los empleados de una oficina de ventas de papel.', FALSE, 'posters/the_office.jpeg',             NULL, '#1d4ed8', '#93c5fd', 89.00,  'local', '8',  TRUE),
  (10, 'Dark',                    'serie',    2017, NULL,      3,    'La desaparición de un niño en un pueblo alemán revela secretos que conectan a varias generaciones a través del tiempo.', FALSE, 'posters/dark.jpeg',                   NULL, '#0f172a', '#6366f1', 89.00,  'local', '10', TRUE),
  (11, 'The Amazing Spider-Man',  'pelicula', 2012, '136 min', NULL, 'Peter Parker, un adolescente que obtiene poderes tras la picadura de una araña, investiga el pasado de sus padres y se enfrenta al Lagarto.', FALSE, 'posters/spiderman.jpeg',              NULL, '#3730a3', '#60a5fa', 49.00,  'local', '11', TRUE),
  (12, 'Juego de tronos',         'serie',    2011, NULL,      8,    'Varias familias nobles se disputan el control del trono de hierro mientras una amenaza antigua despierta en el norte.', FALSE, 'posters/got.jpeg',                    NULL, '#1e293b', '#3b82f6', 89.00,  'local', '12', TRUE),
  (13, 'El laberinto del fauno',  'pelicula', 2006, '118 min', NULL, 'En la España de la posguerra, una niña descubre un mundo mágico y debe superar tres pruebas.', FALSE, 'posters/el_laberinto_del_fauno.jpeg', NULL, '#134e4a', '#38bdf8', 49.00,  'local', '13', TRUE),
  (14, 'Black Mirror',            'serie',    2011, NULL,      6,    'Historias independientes que exploran el lado oscuro de la tecnología y su efecto en la sociedad.', FALSE, 'posters/black_mirror.jpeg',           NULL, '#0f172a', '#64748b', 89.00,  'local', '14', TRUE),
  (15, 'Gladiador',               'pelicula', 2000, '155 min', NULL, 'Un general romano traicionado se convierte en gladiador y busca vengarse del emperador que destruyó a su familia.', FALSE, 'posters/gladiador.jpeg',              NULL, '#1e40af', '#93c5fd', 49.00,  'local', '15', TRUE),
  (18, 'Chernobyl',               'serie',    2019, NULL,      1,    'Recrea el desastre nuclear de 1986 y los esfuerzos de quienes intentaron contener sus consecuencias.', FALSE, 'posters/chernobyl.jpeg',              NULL, '#0c4a6e', '#38bdf8', 89.00,  'local', '18', TRUE),
  (21, 'Shrek',                   'pelicula', 2001, '90 min',  NULL, 'Un ogro gruñón que solo quiere vivir tranquilo en su pantano debe rescatar a una princesa para recuperar su hogar, acompañado por un burro parlanchín.', FALSE, 'posters/shrek.jpeg',                  NULL, '#14532d', '#60a5fa', 49.00,  'local', '21', TRUE),
  (22, 'Up',                      'pelicula', 2009, '96 min',  NULL, 'Un viudo de edad avanzada ata miles de globos a su casa y emprende el viaje de sus sueños a Sudamérica, sin saber que un niño explorador viaja con él.', FALSE, 'posters/up.jpeg',                     NULL, '#0369a1', '#7dd3fc', 49.00,  'local', '22', TRUE),
  (23, 'WALL·E',                  'pelicula', 2008, '98 min',  NULL, 'Un pequeño robot que limpia una Tierra abandonada se enamora de una sonda y la sigue por el espacio, en una aventura que puede cambiar el destino de la humanidad.', FALSE, 'posters/walle.jpeg',                  NULL, '#1e3a8a', '#38bdf8', 49.00,  'local', '23', TRUE),
  (24, 'Dumbo',                   'pelicula', 1941, '64 min',  NULL, 'Un pequeño elefante del circo, burlado por sus enormes orejas, descubre con ayuda de un ratón que esas orejas le permiten volar.', FALSE, 'posters/dumbo.jpeg',                  NULL, '#4338ca', '#a5b4fc', 49.00,  'local', '24', TRUE),
  (25, 'Son como niños',          'pelicula', 2010, '102 min', NULL, 'Cinco amigos que fueron compañeros de basquetbol en la infancia se reencuentran con sus familias para pasar un fin de semana en un lago tras la muerte de su antiguo entrenador.', FALSE, 'posters/son_como_ninos.jpeg',         NULL, '#0284c7', '#bae6fd', 49.00,  'local', '25', TRUE),
  (26, 'Malcolm el de en medio',  'serie',    2000, NULL,      7,    'Malcolm, un niño genio, intenta sobrevivir al caos de su familia disfuncional, con tres hermanos más y unos padres siempre desbordados.', FALSE, 'posters/malcom_in_the_middle.jpeg',   NULL, '#1d4ed8', '#93c5fd', 89.00,  'local', '26', TRUE),
  (27, 'IT: Bienvenidos a Derry', 'serie',    2025, NULL,      1,    'Precuela de la película «It», ambientada en 1962: la desaparición de un niño en el pueblo de Derry, Maine, despierta un mal antiguo que acecha a sus habitantes.', FALSE, 'posters/welcome_to_derry.jpeg',       NULL, '#0f172a', '#3b82f6', 129.00, 'local', '27', TRUE)
ON CONFLICT (id) DO UPDATE SET
  title            = EXCLUDED.title,
  content_type     = EXCLUDED.content_type,
  release_year     = EXCLUDED.release_year,
  duration_label   = EXCLUDED.duration_label,
  seasons_count    = EXCLUDED.seasons_count,
  synopsis         = EXCLUDED.synopsis,
  is_featured      = EXCLUDED.is_featured,
  poster_path      = EXCLUDED.poster_path,
  color_primary    = EXCLUDED.color_primary,
  color_secondary  = EXCLUDED.color_secondary,
  individual_price = EXCLUDED.individual_price,
  external_source  = EXCLUDED.external_source,
  external_id      = EXCLUDED.external_id,
  is_active        = EXCLUDED.is_active,
  updated_at       = NOW();

-- Sincroniza la secuencia autoincremental de catalog_items con el ID máximo cargado
SELECT setval(
  pg_get_serial_sequence('catalog_items', 'id'),
  COALESCE((SELECT MAX(id) FROM catalog_items), 1),
  (SELECT COUNT(*) > 0 FROM catalog_items)
);

-- ----------------------------------------------------------------------------
-- 3. Relación muchos a muchos (catalog_item_genres) para los 20 títulos
-- ----------------------------------------------------------------------------
INSERT INTO catalog_item_genres (catalog_item_id, genre_id)
SELECT seed_rel.catalog_item_id, g.id
FROM (
  VALUES
    (1,  'Ciencia ficción'),
    (2,  'Animación'),
    (3,  'Misterio'),
    (5,  'Drama'),
    (6,  'Animación'),
    (8,  'Comedia'),
    (10, 'Misterio'),
    (11, 'Acción'),
    (12, 'Fantasía'),
    (13, 'Fantasía'),
    (14, 'Ciencia ficción'),
    (15, 'Acción'),
    (18, 'Drama'),
    (21, 'Animación'),
    (22, 'Animación'),
    (23, 'Animación'),
    (24, 'Animación'),
    (25, 'Comedia'),
    (26, 'Comedia'),
    (27, 'Terror')
) AS seed_rel (catalog_item_id, genre_name)
JOIN genres g ON g.name = seed_rel.genre_name
ON CONFLICT (catalog_item_id, genre_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Planes de membresía oficiales: Mensual (30 días) y Anual (365 días)
-- ----------------------------------------------------------------------------
INSERT INTO membership_plans (
  code,
  name,
  billing_period,
  duration_days,
  price,
  description,
  is_active
)
VALUES
  (
    'mensual',
    'Membresía Mensual',
    'mensual',
    30,
    149.00,
    'Acceso ilimitado a todas las películas y series de PonyCine durante 30 días.',
    TRUE
  ),
  (
    'anual',
    'Membresía Anual',
    'anual',
    365,
    1399.00,
    'Acceso ilimitado a todo el catálogo durante 365 días con ahorro equivalente a más de 2 meses.',
    TRUE
  )
ON CONFLICT (code) DO UPDATE SET
  name           = EXCLUDED.name,
  billing_period = EXCLUDED.billing_period,
  duration_days  = EXCLUDED.duration_days,
  price          = EXCLUDED.price,
  description    = EXCLUDED.description,
  is_active      = EXCLUDED.is_active;

COMMIT;
