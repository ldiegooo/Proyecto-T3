import { useEffect, useState } from "react";

// Póster con imagen local (public/posters) o URL remota (TMDB).
// Si no hay imagen o falla la carga, muestra el degradado con el título.
export default function Poster({ item, className, children }) {
  const [fallo, setFallo] = useState(false);
  const [c1, c2] = Array.isArray(item.color)
    ? item.color
    : ["#1e3a8a", "#60a5fa"];

  useEffect(() => {
    setFallo(false);
  }, [item.poster]);

  const hayImagen = Boolean(item.poster) && !fallo;
  const esUrlExternaOAboluta =
    typeof item.poster === "string" &&
    (item.poster.startsWith("http://") ||
      item.poster.startsWith("https://") ||
      item.poster.startsWith("/"));

  const rutaImagen = hayImagen
    ? esUrlExternaOAboluta
      ? item.poster
      : `${import.meta.env.BASE_URL}${item.poster}`
    : "";

  return (
    <div
      className={className}
      style={{ backgroundImage: `linear-gradient(160deg, ${c1}, ${c2})` }}
    >
      {hayImagen ? (
        <img
          className="poster__img"
          src={rutaImagen}
          alt={`Póster de ${item.titulo}`}
          loading="lazy"
          onError={() => setFallo(true)}
        />
      ) : (
        <span className="card__poster-titulo">{item.titulo}</span>
      )}
      {children}
    </div>
  );
}
