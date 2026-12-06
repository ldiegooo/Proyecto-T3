import { ORDENES } from "../utils/orden";

const TIPOS = [
  { valor: "todos", etiqueta: "Todas" },
  { valor: "pelicula", etiqueta: "Películas" },
  { valor: "serie", etiqueta: "Series" },
];

export default function FilterBar({
  tipo,
  onTipo,
  genero,
  onGenero,
  generos,
  orden,
  onOrden,
  totalFavoritos,
}) {
  return (
    <div className="filters">
      <div className="chips">
        {TIPOS.map((t) => (
          <button
            key={t.valor}
            className={`chip ${tipo === t.valor ? "chip--activo" : ""}`}
            onClick={() => onTipo(t.valor)}
          >
            {t.etiqueta}
          </button>
        ))}
        <button
          className={`chip chip--fav ${tipo === "favoritos" ? "chip--activo" : ""}`}
          onClick={() => onTipo("favoritos")}
        >
          ♥ Favoritos ({totalFavoritos})
        </button>
      </div>

      <div className="selects">
        <select
          className="select"
          aria-label="Filtrar por género"
          value={genero}
          onChange={(e) => onGenero(e.target.value)}
        >
          <option value="todos">Todos los géneros</option>
          {generos.map((g) => {
            const nombre = typeof g === "string" ? g : g.name;
            const clave = typeof g === "string" ? g : g.id ?? g.name;
            return (
              <option key={clave} value={nombre}>
                {nombre}
              </option>
            );
          })}
        </select>

        <select
          className="select"
          aria-label="Ordenar por"
          value={orden}
          onChange={(e) => onOrden(e.target.value)}
        >
          {ORDENES.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
