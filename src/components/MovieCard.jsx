import Poster from "./Poster";
import { formatearPrecio } from "../utils/formato";

export default function MovieCard({
  item,
  esFavorito,
  esComprado = false,
  onFavorito,
  onSeleccionar,
}) {
  const adquirido = Boolean(esComprado || item.comprado);
  const esTemporalTmdb = typeof item.id === "string" && item.id.startsWith("tmdb-");

  return (
    <article className="card">
      {/* Botón de favorito: solo para ítems persistidos en el catálogo */}
      {!esTemporalTmdb && (
        <button
          className={`card__fav ${esFavorito ? "card__fav--activo" : ""}`}
          onClick={() => onFavorito(item.id)}
          aria-pressed={esFavorito}
          aria-label={
            esFavorito
              ? `Quitar ${item.titulo} de favoritos`
              : `Agregar ${item.titulo} a favoritos`
          }
        >
          {esFavorito ? "♥" : "♡"}
        </button>
      )}

      <button
        className="card__abrir"
        onClick={() => onSeleccionar(item)}
        aria-label={`Ver detalle de ${item.titulo}`}
      >
        <Poster item={item} className="card__poster">
          {adquirido ? (
            <span className="card__etiqueta card__etiqueta--adquirido">
              Adquirido
            </span>
          ) : (
            item.precio !== undefined && (
              <span className="card__etiqueta">
                {formatearPrecio(item.precio)}
              </span>
            )
          )}
        </Poster>
        <h2 className="card__titulo">{item.titulo}</h2>
        <p className="card__genero">
          {item.tipo === "pelicula" ? "Película" : "Serie"} · {item.genero}
          {item.fuente === "tmdb" ? " · TMDB" : ""}
        </p>
      </button>
    </article>
  );
}
