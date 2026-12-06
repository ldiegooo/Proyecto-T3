// Input controlado con opción discreta para extender la búsqueda hacia TMDB (>= 2 caracteres).
export default function SearchBar({
  valor,
  onCambio,
  incluirTmdb = false,
  cargandoTmdb = false,
  onAlternarTmdb,
}) {
  const mostrarBotonTmdb = valor.trim().length >= 2;

  return (
    <div className="search-contenedor">
      <div className="search-fila">
        <input
          className="search"
          type="search"
          placeholder="Buscar películas o series..."
          aria-label="Buscar por título"
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
        />
        {mostrarBotonTmdb && onAlternarTmdb && (
          <button
            type="button"
            className={`chip search__tmdb-btn ${incluirTmdb ? "chip--activo" : ""}`}
            onClick={onAlternarTmdb}
            aria-pressed={incluirTmdb}
          >
            {cargandoTmdb
              ? "Buscando en TMDB..."
              : incluirTmdb
                ? "✓ Buscando en TMDB"
                : "Buscar también en TMDB"}
          </button>
        )}
      </div>
    </div>
  );
}
