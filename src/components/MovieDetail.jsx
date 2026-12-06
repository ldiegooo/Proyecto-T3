import { useEffect, useState } from "react";
import Poster from "./Poster";
import {
  fetchTitleDetail,
  importTmdbTitle,
  purchaseTitle,
} from "../services/api";
import { formatearPrecio, textoDuracion } from "../utils/formato";

// Ventana modal con la información completa de un título, importación TMDB y compra simulada.
export default function MovieDetail({
  item,
  usuario,
  membresiaActiva,
  esFavorito,
  esCompradoInicial = false,
  onFavorito,
  onRequerirAuth,
  onTituloImportado,
  onCompraExitosa,
  onCerrar,
}) {
  const [detalle, setDetalle] = useState(item);
  const [comprado, setComprado] = useState(
    Boolean(esCompradoInicial || item.comprado)
  );
  const [verificandoDetalle, setVerificandoDetalle] = useState(false);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [reciboCompra, setReciboCompra] = useState(null);
  const [mensajeExito, setMensajeExito] = useState("");
  const [errorAccion, setErrorAccion] = useState("");

  useEffect(() => {
    setDetalle(item);
    setComprado(Boolean(esCompradoInicial || item.comprado));
    setReciboCompra(null);
    setMensajeExito("");
    setErrorAccion("");
  }, [item, esCompradoInicial]);

  // Cerrar con la tecla Escape y bloquear el scroll del fondo.
  useEffect(() => {
    const alPresionar = (e) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alPresionar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", alPresionar);
      document.body.style.overflow = "";
    };
  }, [onCerrar]);

  const esIdNumerico = Number.isInteger(detalle.id) && detalle.id > 0;

  // Si el título ya existe en el catálogo local y hay sesión activa, verifica estado real en GET /api/titulos/:id
  useEffect(() => {
    let cancelado = false;

    async function sincronizarDetalle() {
      if (!usuario || !esIdNumerico) return;
      setVerificandoDetalle(true);
      try {
        const actualizado = await fetchTitleDetail(detalle.id);
        if (!cancelado && actualizado) {
          setDetalle((prev) => ({ ...prev, ...actualizado }));
          if (typeof actualizado.comprado === "boolean") {
            setComprado(actualizado.comprado);
          }
        }
      } catch {
        // Si falla la sincronización puntual se conserva el estado actual
      } finally {
        if (!cancelado) setVerificandoDetalle(false);
      }
    }

    sincronizarDetalle();
    return () => {
      cancelado = true;
    };
  }, [usuario, esIdNumerico, detalle.id]);

  const manejarImportarTmdb = async () => {
    setErrorAccion("");
    setMensajeExito("");

    if (!usuario) {
      onRequerirAuth(
        "Inicia sesión o regístrate para importar títulos de TMDB al catálogo."
      );
      return;
    }

    setProcesandoAccion(true);
    try {
      const importado = await importTmdbTitle({
        externalId: detalle.externalId,
        tipo: detalle.tipo,
      });
      setDetalle(importado);
      setMensajeExito(
        "Título importado al catálogo de PonyCine. Ya puedes adquirirlo o agregarlo a favoritos."
      );
      if (onTituloImportado) {
        onTituloImportado(importado);
      }
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : "No se pudo importar el título."
      );
    } finally {
      setProcesandoAccion(false);
    }
  };

  const manejarCompra = async () => {
    setErrorAccion("");
    setMensajeExito("");

    if (!usuario) {
      onRequerirAuth(
        `Inicia sesión o crea tu cuenta para comprar «${detalle.titulo}».`
      );
      return;
    }

    setProcesandoAccion(true);
    try {
      let itemParaComprar = detalle;

      // Si proviene de búsqueda TMDB y aún no está persistido en catalog_items, se importa primero
      if (!Number.isInteger(itemParaComprar.id)) {
        itemParaComprar = await importTmdbTitle({
          externalId: detalle.externalId,
          tipo: detalle.tipo,
        });
        setDetalle(itemParaComprar);
        if (onTituloImportado) {
          onTituloImportado(itemParaComprar);
        }
      }

      const recibo = await purchaseTitle(itemParaComprar.id);
      setComprado(true);
      setReciboCompra(recibo);
      if (onCompraExitosa) {
        onCompraExitosa(recibo, itemParaComprar);
      }
    } catch (err) {
      if (err?.status === 409) {
        setComprado(true);
      }
      setErrorAccion(
        err instanceof Error ? err.message : "No fue posible procesar la compra."
      );
    } finally {
      setProcesandoAccion(false);
    }
  };

  const esPelicula = detalle.tipo === "pelicula";
  const dato = textoDuracion(detalle);
  const textoGeneros =
    Array.isArray(detalle.generos) && detalle.generos.length > 0
      ? detalle.generos.join(", ")
      : detalle.genero;

  return (
    <div className="modal" onClick={onCerrar}>
      <div
        className="modal__caja"
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle de ${detalle.titulo}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal__cerrar" onClick={onCerrar} aria-label="Cerrar">
          ✕
        </button>

        <Poster item={detalle} className="modal__poster" />

        <div className="modal__info">
          <h2 className="modal__titulo">{detalle.titulo}</h2>
          <p className="modal__meta">
            {esPelicula ? "Película" : "Serie"} · {textoGeneros} · {detalle.anio}{" "}
            · {dato}
            {detalle.fuente === "tmdb" ? " · Fuente: TMDB" : ""}
          </p>
          <p className="modal__sinopsis">{detalle.sinopsis}</p>

          {/* Bloque comercial: precio individual, membresía activa y compra simulada */}
          <div className="modal__comercial">
            <div className="modal__precio-fila">
              <span className="modal__precio-etiqueta">Compra individual:</span>
              <strong className="modal__precio-valor">
                {formatearPrecio(detalle.precio)}
              </strong>
            </div>

            {membresiaActiva && (
              <p className="aviso aviso--membresia">
                ★ Tu <strong>{membresiaActiva.planName}</strong> vigente ya incluye
                acceso a este título, o puedes adquirirlo de forma permanente en tu
                biblioteca personal.
              </p>
            )}

            {reciboCompra && (
              <div className="aviso aviso--exito" role="status">
                <strong>¡Compra simulada registrada!</strong>
                <span>
                  Folio de pago: <code>{reciboCompra.paymentReference}</code> · Monto:{" "}
                  {formatearPrecio(reciboCompra.amountPaid)}
                </span>
              </div>
            )}

            {mensajeExito && !reciboCompra && (
              <p className="aviso aviso--exito" role="status">
                {mensajeExito}
              </p>
            )}

            {errorAccion && (
              <p className="aviso aviso--error" role="alert">
                {errorAccion}
              </p>
            )}

            <div className="modal__acciones">
              {!esIdNumerico && (
                <button
                  type="button"
                  className="btn"
                  disabled={procesandoAccion}
                  onClick={manejarImportarTmdb}
                >
                  {procesandoAccion ? "Importando..." : "Importar al catálogo"}
                </button>
              )}

              {comprado ? (
                <button
                  type="button"
                  className="btn btn--adquirido"
                  disabled
                >
                  ✓ Título adquirido
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--primario"
                  disabled={procesandoAccion || verificandoDetalle}
                  onClick={manejarCompra}
                >
                  {procesandoAccion
                    ? "Procesando..."
                    : `Comprar por ${formatearPrecio(detalle.precio)}`}
                </button>
              )}

              {esIdNumerico && (
                <button
                  type="button"
                  className={`modal__fav ${esFavorito ? "modal__fav--activo" : ""}`}
                  onClick={() => onFavorito(detalle.id)}
                  aria-pressed={esFavorito}
                >
                  {esFavorito ? "♥ En favoritos" : "♡ Agregar a favoritos"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
