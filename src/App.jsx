import { useEffect, useState } from "react";
import { ORDENES } from "./utils/orden";
import {
  clearStoredToken,
  fetchCurrentUser,
  fetchGenres,
  fetchMembershipPlans,
  fetchMyPurchasedItems,
  fetchTitles,
  getStoredToken,
  searchTmdb,
  setStoredToken,
} from "./services/api";
import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import FilterBar from "./components/FilterBar";
import Hero from "./components/Hero";
import MovieGrid from "./components/MovieGrid";
import MovieDetail from "./components/MovieDetail";
import AuthModal from "./components/AuthModal";
import MembershipModal from "./components/MembershipModal";
import HistoryModal from "./components/HistoryModal";

const CLAVE_FAVORITOS = "ponycine-favoritos";
const CLAVE_ANTERIOR = "cinespot-favoritos"; // nombre anterior: se lee una vez para no perder favoritos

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
  // Catálogo y filtros principales
  const [catalogo, setCatalogo] = useState([]);
  const [generos, setGeneros] = useState([]);
  const [planesMembresia, setPlanesMembresia] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCatalogo, setErrorCatalogo] = useState("");
  const [intentoCarga, setIntentoCarga] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("todos"); // "todos" | "pelicula" | "serie" | "favoritos"
  const [genero, setGenero] = useState("todos");
  const [orden, setOrden] = useState("recomendado");
  const [seleccionado, setSeleccionado] = useState(null);
  const [favoritos, setFavoritos] = useState(cargarFavoritos);

  // Sesión de usuario, compras y membresías
  const [usuario, setUsuario] = useState(null);
  const [membresiaActiva, setMembresiaActiva] = useState(null);
  const [compradosIds, setCompradosIds] = useState([]);

  // Ventanas modales de negocio
  const [modalAuth, setModalAuth] = useState({ abierto: false, mensaje: "" });
  const [mostrarMembresias, setMostrarMembresias] = useState(false);
  const [mostrarHistorial, setMostrarHistorial] = useState(false);

  // Búsqueda opcional extendida hacia TMDB
  const [incluirTmdb, setIncluirTmdb] = useState(false);
  const [resultadosTmdb, setResultadosTmdb] = useState([]);
  const [cargandoTmdb, setCargandoTmdb] = useState(false);
  const [avisoTmdb, setAvisoTmdb] = useState("");

  // Guarda favoritos en localStorage ante cada cambio.
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
    } catch {
      // Si el navegador bloquea el almacenamiento, la app sigue funcionando.
    }
  }, [favoritos]);

  // Carga inicial de catálogo, géneros y oferta pública de membresías.
  useEffect(() => {
    let cancelado = false;

    async function cargarCatalogoInicial() {
      setCargando(true);
      setErrorCatalogo("");

      try {
        const [titulos, generosRecibidos, planesRecibidos] = await Promise.all([
          fetchTitles(),
          fetchGenres(),
          fetchMembershipPlans().catch(() => []),
        ]);

        if (!Array.isArray(titulos) || !Array.isArray(generosRecibidos)) {
          throw new Error("El servidor devolvió datos de catálogo inválidos.");
        }

        if (!cancelado) {
          setCatalogo(titulos);
          setGeneros(generosRecibidos);
          if (Array.isArray(planesRecibidos)) {
            setPlanesMembresia(planesRecibidos);
          }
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

    cargarCatalogoInicial();
    return () => {
      cancelado = true;
    };
  }, [intentoCarga]);

  // Restaura la sesión si existe un JWT guardado en localStorage.
  useEffect(() => {
    let cancelado = false;

    async function restaurarSesion() {
      const tokenGuardado = getStoredToken();
      if (!tokenGuardado) return;

      try {
        const [perfil, misCompras] = await Promise.all([
          fetchCurrentUser(),
          fetchMyPurchasedItems().catch(() => []),
        ]);

        if (!cancelado && perfil?.user) {
          setUsuario(perfil.user);
          setMembresiaActiva(perfil.activeMembership || null);
          if (Array.isArray(misCompras)) {
            setCompradosIds(misCompras.map((c) => c.id));
          }
        }
      } catch (err) {
        if (!cancelado && err?.status === 401) {
          clearStoredToken();
          setUsuario(null);
          setMembresiaActiva(null);
          setCompradosIds([]);
        }
      }
    }

    restaurarSesion();
    return () => {
      cancelado = true;
    };
  }, []);

  // Consulta opcional a /api/tmdb/search cuando incluirTmdb está activo y hay >= 2 letras.
  useEffect(() => {
    const texto = busqueda.trim();
    if (!incluirTmdb || texto.length < 2) {
      setResultadosTmdb([]);
      setAvisoTmdb("");
      setCargandoTmdb(false);
      return;
    }

    let cancelado = false;
    const temporizador = setTimeout(async () => {
      setCargandoTmdb(true);
      setAvisoTmdb("");

      const tipoTmdb =
        tipo === "pelicula" || tipo === "serie" ? tipo : "todos";

      try {
        const externos = await searchTmdb(texto, tipoTmdb);
        if (!cancelado) {
          setResultadosTmdb(Array.isArray(externos) ? externos : []);
        }
      } catch (err) {
        if (!cancelado) {
          setResultadosTmdb([]);
          if (err?.status === 503) {
            setAvisoTmdb(
              "La búsqueda externa en TMDB no está disponible actualmente (TMDB_API_KEY pendiente en el servidor). Puedes seguir explorando todo el catálogo local."
            );
          } else {
            setAvisoTmdb(
              err instanceof Error
                ? err.message
                : "No fue posible consultar TMDB en este momento."
            );
          }
        }
      } finally {
        if (!cancelado) setCargandoTmdb(false);
      }
    }, 350);

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [busqueda, tipo, incluirTmdb]);

  // Si se borra la búsqueda a menos de 2 caracteres, apaga el modo TMDB.
  const manejarCambioBusqueda = (nuevoValor) => {
    setBusqueda(nuevoValor);
    if (nuevoValor.trim().length < 2) {
      setIncluirTmdb(false);
      setResultadosTmdb([]);
      setAvisoTmdb("");
    }
  };

  const alternarFavorito = (id) => {
    setFavoritos((actuales) =>
      actuales.includes(id)
        ? actuales.filter((f) => f !== id)
        : [...actuales, id]
    );
  };

  const manejarAutenticado = async ({ token, user }) => {
    setStoredToken(token);
    setUsuario(user);
    setModalAuth({ abierto: false, mensaje: "" });

    try {
      const [perfil, misCompras] = await Promise.all([
        fetchCurrentUser(),
        fetchMyPurchasedItems().catch(() => []),
      ]);
      setMembresiaActiva(perfil?.activeMembership || null);
      if (Array.isArray(misCompras)) {
        setCompradosIds(misCompras.map((c) => c.id));
      }
    } catch {
      // Si alguna consulta complementaria falla, la sesión principal ya quedó activa
    }
  };

  const manejarCerrarSesion = () => {
    clearStoredToken();
    setUsuario(null);
    setMembresiaActiva(null);
    setCompradosIds([]);
    setMostrarHistorial(false);
  };

  const abrirAuthConMensaje = (mensaje = "") => {
    setModalAuth({ abierto: true, mensaje });
  };

  const manejarTituloImportado = (itemImportado) => {
    setCatalogo((actual) => {
      const existe = actual.some((t) => t.id === itemImportado.id);
      return existe
        ? actual.map((t) => (t.id === itemImportado.id ? itemImportado : t))
        : [...actual, itemImportado];
    });

    setResultadosTmdb((actual) =>
      actual.map((t) =>
        t.externalId && t.externalId === itemImportado.externalId
          ? itemImportado
          : t
      )
    );
  };

  const manejarCompraExitosa = (_recibo, itemComprado) => {
    setCompradosIds((actuales) =>
      actuales.includes(itemComprado.id)
        ? actuales
        : [...actuales, itemComprado.id]
    );
    setCatalogo((actual) =>
      actual.map((t) =>
        t.id === itemComprado.id ? { ...t, comprado: true } : t
      )
    );
  };

  // Valores derivados en cada render
  const enFavoritos = tipo === "favoritos";
  const totalFavoritos = catalogo.filter((item) =>
    favoritos.includes(item.id)
  ).length;

  const resultados = catalogo.filter((item) => {
    const coincideTitulo = item.titulo
      .toLowerCase()
      .includes(busqueda.trim().toLowerCase());
    const coincideTipo =
      tipo === "todos" ||
      (enFavoritos ? favoritos.includes(item.id) : item.tipo === tipo);
    const listaGeneros = Array.isArray(item.generos)
      ? item.generos
      : [item.genero];
    const coincideGenero =
      genero === "todos" ||
      item.genero === genero ||
      listaGeneros.includes(genero);
    return coincideTitulo && coincideTipo && coincideGenero;
  });

  const comparar = ORDENES.find((o) => o.valor === orden)?.comparar;
  if (comparar) resultados.sort(comparar);

  // Evita duplicar en la sección TMDB títulos que ya están importados y visibles arriba
  const idsLocalesEnResultados = new Set(resultados.map((r) => r.id));
  const titulosLocalesLower = new Set(
    resultados.map((r) => r.titulo.trim().toLowerCase())
  );
  const tmdbFiltrados = resultadosTmdb.filter(
    (ext) =>
      !idsLocalesEnResultados.has(ext.id) &&
      !titulosLocalesLower.has(ext.titulo.trim().toLowerCase())
  );

  // El destacado solo se muestra en la vista general (sin búsqueda ni filtros).
  const destacado = catalogo.find((item) => item.destacado);
  const mostrarDestacado =
    destacado && busqueda.trim() === "" && tipo === "todos" && genero === "todos";

  const mensajeVacio =
    enFavoritos && totalFavoritos === 0
      ? "Aún no tienes favoritos. Toca el corazón de una tarjeta para agregarla."
      : "No se encontraron resultados en el catálogo local.";

  return (
    <div className="app">
      <Header
        usuario={usuario}
        membresiaActiva={membresiaActiva}
        onAbrirAuth={() => abrirAuthConMensaje("")}
        onAbrirMembresias={() => setMostrarMembresias(true)}
        onAbrirHistorial={() => setMostrarHistorial(true)}
        onCerrarSesion={manejarCerrarSesion}
      />

      <SearchBar
        valor={busqueda}
        onCambio={manejarCambioBusqueda}
        incluirTmdb={incluirTmdb}
        cargandoTmdb={cargandoTmdb}
        onAlternarTmdb={() => setIncluirTmdb((prev) => !prev)}
      />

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
        <div className="aviso aviso--error" role="alert">
          <p>No se pudo cargar el catálogo. {errorCatalogo}</p>
          <button
            className="btn btn--compacto"
            onClick={() => setIntentoCarga((intento) => intento + 1)}
          >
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
          compradosIds={compradosIds}
          onFavorito={alternarFavorito}
          onSeleccionar={setSeleccionado}
          mensajeVacio={mensajeVacio}
        />
      )}

      {incluirTmdb && busqueda.trim().length >= 2 && (
        <section className="tmdb-seccion" aria-label="Resultados desde TMDB">
          <div className="tmdb-encabezado">
            <h2 className="seccion-titulo">Resultados adicionales en TMDB</h2>
            <span className="tmdb-subtitulo">
              Haz clic en cualquier título para importarlo y comprarlo en PonyCine.
            </span>
          </div>

          {avisoTmdb && (
            <p className="aviso aviso--info" role="status">
              {avisoTmdb}
            </p>
          )}

          {!avisoTmdb && !cargandoTmdb && (
            <MovieGrid
              items={tmdbFiltrados}
              favoritos={favoritos}
              compradosIds={compradosIds}
              onFavorito={alternarFavorito}
              onSeleccionar={setSeleccionado}
              mensajeVacio="No se encontraron resultados adicionales en TMDB."
            />
          )}
        </section>
      )}

      {seleccionado && (
        <MovieDetail
          item={seleccionado}
          usuario={usuario}
          membresiaActiva={membresiaActiva}
          esFavorito={favoritos.includes(seleccionado.id)}
          esCompradoInicial={compradosIds.includes(seleccionado.id)}
          onFavorito={alternarFavorito}
          onRequerirAuth={(msg) => abrirAuthConMensaje(msg)}
          onTituloImportado={manejarTituloImportado}
          onCompraExitosa={manejarCompraExitosa}
          onCerrar={() => setSeleccionado(null)}
        />
      )}

      {modalAuth.abierto && (
        <AuthModal
          mensajeContexto={modalAuth.mensaje}
          onAutenticado={manejarAutenticado}
          onCerrar={() => setModalAuth({ abierto: false, mensaje: "" })}
        />
      )}

      {mostrarMembresias && (
        <MembershipModal
          planesIniciales={planesMembresia}
          usuario={usuario}
          membresiaActiva={membresiaActiva}
          onRequerirAuth={(msg) => {
            setMostrarMembresias(false);
            abrirAuthConMensaje(msg);
          }}
          onMembresiaContratada={(nueva) => setMembresiaActiva(nueva)}
          onCerrar={() => setMostrarMembresias(false)}
        />
      )}

      {mostrarHistorial && usuario && (
        <HistoryModal
          usuario={usuario}
          onCerrar={() => setMostrarHistorial(false)}
        />
      )}
    </div>
  );
}
