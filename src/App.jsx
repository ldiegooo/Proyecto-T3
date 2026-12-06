import { useEffect, useState } from "react";
import { ORDENES } from "./utils/orden";
import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import FilterBar from "./components/FilterBar";
import Hero from "./components/Hero";
import MovieGrid from "./components/MovieGrid";
import MovieDetail from "./components/MovieDetail";

const CLAVE_FAVORITOS = "ponycine-favoritos";
const CLAVE_ANTERIOR = "cinespot-favoritos"; // nombre anterior: se lee una vez para no perder favoritos

async function obtenerJson(ruta) {
  const respuesta = await fetch(ruta);
  if (!respuesta.ok) {
    throw new Error(`La solicitud falló (${respuesta.status}).`);
  }
  return respuesta.json();
}

// Lee los favoritos guardados (solo ids). Si no hay nada o falla, arranca vacío.
function cargarFavoritos() {
  try {
    const guardado = JSON.parse(
      localStorage.getItem(CLAVE_FAVORITOS) ?? localStorage.getItem(CLAVE_ANTERIOR)
    );
    return Array.isArray(guardado) ? guardado : [];
  } catch {
    return [];
  }
}

export default function App() {
  // Estado de la aplicación: vive en App y se pasa a los hijos por props.
  const [catalogo, setCatalogo] = useState([]);
  const [generos, setGeneros] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCatalogo, setErrorCatalogo] = useState("");
  const [intentoCarga, setIntentoCarga] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("todos"); // "todos" | "pelicula" | "serie" | "favoritos"
  const [genero, setGenero] = useState("todos");
  const [orden, setOrden] = useState("recomendado");
  const [seleccionado, setSeleccionado] = useState(null); // item abierto en el detalle
  const [favoritos, setFavoritos] = useState(cargarFavoritos); // arreglo de ids

  // Efecto: cada vez que cambian los favoritos se guardan en localStorage.
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
    } catch {
      // Si el navegador bloquea el almacenamiento, la app sigue funcionando.
    }
  }, [favoritos]);

  useEffect(() => {
    let cancelado = false;

    async function cargarCatalogo() {
      setCargando(true);
      setErrorCatalogo("");

      try {
        const [titulos, generosRecibidos] = await Promise.all([
          obtenerJson("/api/titulos"),
          obtenerJson("/api/generos"),
        ]);
        if (!Array.isArray(titulos) || !Array.isArray(generosRecibidos)) {
          throw new Error("El servidor devolvió datos de catálogo inválidos.");
        }
        if (!cancelado) {
          setCatalogo(titulos);
          setGeneros(generosRecibidos);
        }
      } catch (error) {
        if (!cancelado) {
          setErrorCatalogo(
            error instanceof Error ? error.message : "Error inesperado al cargar."
          );
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    cargarCatalogo();
    return () => {
      cancelado = true;
    };
  }, [intentoCarga]);

  // Marca o desmarca: si el id ya está lo quita, si no, lo agrega.
  const alternarFavorito = (id) => {
    setFavoritos((actuales) =>
      actuales.includes(id)
        ? actuales.filter((f) => f !== id)
        : [...actuales, id]
    );
  };

  // Valores derivados: no se guardan en el estado, se calculan en cada render.
  const enFavoritos = tipo === "favoritos";

  // Cuenta solo favoritos que aún existen en el catálogo (por si un título se quitó).
  const totalFavoritos = catalogo.filter((item) => favoritos.includes(item.id)).length;

  const resultados = catalogo.filter((item) => {
    const coincideTitulo = item.titulo
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase());
    const coincideTipo =
      tipo === "todos" ||
      (enFavoritos ? favoritos.includes(item.id) : item.tipo === tipo);
    const coincideGenero = genero === "todos" || item.genero === genero;
    return coincideTitulo && coincideTipo && coincideGenero;
  });

  // filter() ya devolvió un arreglo nuevo, así que se puede ordenar sin tocar el catálogo.
  const comparar = ORDENES.find((o) => o.valor === orden)?.comparar;
  if (comparar) resultados.sort(comparar);

  // El destacado solo se muestra en la vista general (sin búsqueda ni filtros).
  const destacado = catalogo.find((item) => item.destacado);
  const mostrarDestacado =
    destacado && busqueda.trim() === "" && tipo === "todos" && genero === "todos";

  const mensajeVacio =
    enFavoritos && totalFavoritos === 0
      ? "Aún no tienes favoritos. Toca el corazón de una tarjeta para agregarla."
      : "No se encontraron resultados.";

  return (
    <div className="app">
      <Header />

      <SearchBar valor={busqueda} onCambio={setBusqueda} />
      <FilterBar
        tipo={tipo}
        onTipo={setTipo}
        genero={genero}
        onGenero={setGenero}
        generos={generos}
        orden={orden}
        onOrden={setOrden}
        totalFavoritos={totalFavoritos}
      />

      {cargando && <p role="status">Cargando catálogo...</p>}
      {errorCatalogo && (
        <div role="alert">
          <p>No se pudo cargar el catálogo. {errorCatalogo}</p>
          <button onClick={() => setIntentoCarga((intento) => intento + 1)}>
            Reintentar
          </button>
        </div>
      )}

      {mostrarDestacado && (
        <Hero
          item={destacado}
          esFavorito={favoritos.includes(destacado.id)}
          onFavorito={alternarFavorito}
          onVerDetalle={setSeleccionado}
        />
      )}

      {!cargando && !errorCatalogo && (
        <MovieGrid
          items={resultados}
          favoritos={favoritos}
          onFavorito={alternarFavorito}
          onSeleccionar={setSeleccionado}
          mensajeVacio={mensajeVacio}
        />
      )}

      {seleccionado && (
        <MovieDetail
          item={seleccionado}
          esFavorito={favoritos.includes(seleccionado.id)}
          onFavorito={alternarFavorito}
          onCerrar={() => setSeleccionado(null)}
        />
      )}
    </div>
  );
}
