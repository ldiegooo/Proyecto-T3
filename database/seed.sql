INSERT INTO genres (name) VALUES
  ('Acción'),
  ('Animación'),
  ('Ciencia ficción'),
  ('Comedia'),
  ('Drama'),
  ('Fantasía'),
  ('Misterio'),
  ('Terror')
ON CONFLICT (name) DO NOTHING;

INSERT INTO titles (
  id,
  title,
  type,
  genre_id,
  release_year,
  duration_minutes,
  seasons,
  synopsis,
  featured,
  poster_path,
  color_start,
  color_end
)
SELECT
  seed.id,
  seed.title,
  seed.type,
  genres.id,
  seed.release_year,
  seed.duration_minutes,
  seed.seasons,
  seed.synopsis,
  seed.featured,
  seed.poster_path,
  seed.color_start,
  seed.color_end
FROM (
  VALUES
    (1, 'Interstellar', 'pelicula', 'Ciencia ficción', 2014, 169, NULL, 'Un grupo de astronautas viaja a través de un agujero de gusano en busca de un nuevo hogar para la humanidad.', TRUE, 'posters/interstellar.jpeg', '#1e3a8a', '#60a5fa'),
    (2, 'Coco', 'pelicula', 'Animación', 2017, 105, NULL, 'Un niño que sueña con ser músico llega a la Tierra de los Muertos para descubrir la historia de su familia.', FALSE, 'posters/coco.jpeg', '#312e81', '#818cf8'),
    (3, 'Stranger Things', 'serie', 'Misterio', 2016, NULL, 5, 'Un grupo de amigos enfrenta fuerzas sobrenaturales y experimentos secretos en un pequeño pueblo de los años 80.', FALSE, 'posters/stranger_things.jpeg', '#0f172a', '#3b82f6'),
    (5, 'Breaking Bad', 'serie', 'Drama', 2008, NULL, 5, 'Un profesor de química con una enfermedad grave se adentra en el mundo del narcotráfico para asegurar el futuro de su familia.', FALSE, 'posters/breaking_bad.jpeg', '#1e3a8a', '#38bdf8'),
    (6, 'Toy Story', 'pelicula', 'Animación', 1995, 81, NULL, 'Los juguetes de un niño cobran vida cuando nadie los ve, y una rivalidad entre dos de ellos desencadena una gran aventura.', FALSE, 'posters/toy_story.jpeg', '#0369a1', '#7dd3fc'),
    (8, 'The Office', 'serie', 'Comedia', 2005, NULL, 9, 'Un falso documental sobre el día a día de los empleados de una oficina de ventas de papel.', FALSE, 'posters/the_office.jpeg', '#1d4ed8', '#93c5fd'),
    (10, 'Dark', 'serie', 'Misterio', 2017, NULL, 3, 'La desaparición de un niño en un pueblo alemán revela secretos que conectan a varias generaciones a través del tiempo.', FALSE, 'posters/dark.jpeg', '#0f172a', '#6366f1'),
    (11, 'The Amazing Spider-Man', 'pelicula', 'Acción', 2012, 136, NULL, 'Peter Parker, un adolescente que obtiene poderes tras la picadura de una araña, investiga el pasado de sus padres y se enfrenta al Lagarto.', FALSE, 'posters/spiderman.jpeg', '#3730a3', '#60a5fa'),
    (12, 'Juego de tronos', 'serie', 'Fantasía', 2011, NULL, 8, 'Varias familias nobles se disputan el control del trono de hierro mientras una amenaza antigua despierta en el norte.', FALSE, 'posters/got.jpeg', '#1e293b', '#3b82f6'),
    (13, 'El laberinto del fauno', 'pelicula', 'Fantasía', 2006, 118, NULL, 'En la España de la posguerra, una niña descubre un mundo mágico y debe superar tres pruebas.', FALSE, 'posters/el_laberinto_del_fauno.jpeg', '#134e4a', '#38bdf8'),
    (14, 'Black Mirror', 'serie', 'Ciencia ficción', 2011, NULL, 6, 'Historias independientes que exploran el lado oscuro de la tecnología y su efecto en la sociedad.', FALSE, 'posters/black_mirror.jpeg', '#0f172a', '#64748b'),
    (15, 'Gladiador', 'pelicula', 'Acción', 2000, 155, NULL, 'Un general romano traicionado se convierte en gladiador y busca vengarse del emperador que destruyó a su familia.', FALSE, 'posters/gladiador.jpeg', '#1e40af', '#93c5fd'),
    (18, 'Chernobyl', 'serie', 'Drama', 2019, NULL, 1, 'Recrea el desastre nuclear de 1986 y los esfuerzos de quienes intentaron contener sus consecuencias.', FALSE, 'posters/chernobyl.jpeg', '#0c4a6e', '#38bdf8'),
    (21, 'Shrek', 'pelicula', 'Animación', 2001, 90, NULL, 'Un ogro gruñón que solo quiere vivir tranquilo en su pantano debe rescatar a una princesa para recuperar su hogar, acompañado por un burro parlanchín.', FALSE, 'posters/shrek.jpeg', '#14532d', '#60a5fa'),
    (22, 'Up', 'pelicula', 'Animación', 2009, 96, NULL, 'Un viudo de edad avanzada ata miles de globos a su casa y emprende el viaje de sus sueños a Sudamérica, sin saber que un niño explorador viaja con él.', FALSE, 'posters/up.jpeg', '#0369a1', '#7dd3fc'),
    (23, 'WALL·E', 'pelicula', 'Animación', 2008, 98, NULL, 'Un pequeño robot que limpia una Tierra abandonada se enamora de una sonda y la sigue por el espacio, en una aventura que puede cambiar el destino de la humanidad.', FALSE, 'posters/walle.jpeg', '#1e3a8a', '#38bdf8'),
    (24, 'Dumbo', 'pelicula', 'Animación', 1941, 64, NULL, 'Un pequeño elefante del circo, burlado por sus enormes orejas, descubre con ayuda de un ratón que esas orejas le permiten volar.', FALSE, 'posters/dumbo.jpeg', '#4338ca', '#a5b4fc'),
    (25, 'Son como niños', 'pelicula', 'Comedia', 2010, 102, NULL, 'Cinco amigos que fueron compañeros de basquetbol en la infancia se reencuentran con sus familias para pasar un fin de semana en un lago tras la muerte de su antiguo entrenador.', FALSE, 'posters/son_como_ninos.jpeg', '#0284c7', '#bae6fd'),
    (26, 'Malcolm el de en medio', 'serie', 'Comedia', 2000, NULL, 7, 'Malcolm, un niño genio, intenta sobrevivir al caos de su familia disfuncional, con tres hermanos más y unos padres siempre desbordados.', FALSE, 'posters/malcom_in_the_middle.jpeg', '#1d4ed8', '#93c5fd'),
    (27, 'IT: Bienvenidos a Derry', 'serie', 'Terror', 2025, NULL, 1, 'Precuela de la película «It», ambientada en 1962: la desaparición de un niño en el pueblo de Derry, Maine, despierta un mal antiguo que acecha a sus habitantes.', FALSE, 'posters/welcome_to_derry.jpeg', '#0f172a', '#3b82f6')
) AS seed (
  id,
  title,
  type,
  genre,
  release_year,
  duration_minutes,
  seasons,
  synopsis,
  featured,
  poster_path,
  color_start,
  color_end
)
JOIN genres ON genres.name = seed.genre
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  type = EXCLUDED.type,
  genre_id = EXCLUDED.genre_id,
  release_year = EXCLUDED.release_year,
  duration_minutes = EXCLUDED.duration_minutes,
  seasons = EXCLUDED.seasons,
  synopsis = EXCLUDED.synopsis,
  featured = EXCLUDED.featured,
  poster_path = EXCLUDED.poster_path,
  color_start = EXCLUDED.color_start,
  color_end = EXCLUDED.color_end;

SELECT setval(
  pg_get_serial_sequence('titles', 'id'),
  COALESCE(MAX(id), 1),
  COUNT(*) > 0
)
FROM titles;
