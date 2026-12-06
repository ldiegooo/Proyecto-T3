import { useEffect, useState } from "react";
import { fetchUserHistory } from "../services/api";
import { formatearFecha, formatearPrecio } from "../utils/formato";

export default function HistoryModal({ usuario, onCerrar }) {
  const [historial, setHistorial] = useState([]);
  const [resumen, setResumen] = useState({ totalOperations: 0, totalSpent: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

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

  useEffect(() => {
    let cancelado = false;

    async function cargarHistorial() {
      setCargando(true);
      setError("");
      try {
        const respuesta = await fetchUserHistory();
        if (!cancelado) {
          setHistorial(Array.isArray(respuesta?.items) ? respuesta.items : []);
          setResumen(
            respuesta?.summary || { totalOperations: 0, totalSpent: 0 }
          );
        }
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo consultar tu historial."
          );
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    cargarHistorial();
    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <div className="modal" onClick={onCerrar}>
      <div
        className="modal__caja modal__caja--columna modal__caja--ancha"
        role="dialog"
        aria-modal="true"
        aria-label="Mi historial de compras y membresías"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal__cerrar" onClick={onCerrar} aria-label="Cerrar">
          ✕
        </button>

        <h2 className="modal__titulo">Mi Historial en PonyCine</h2>
        <p className="modal__meta">
          Operaciones registradas para la cuenta de{" "}
          <strong>{usuario?.fullName}</strong> ({usuario?.email}).
        </p>

        <div className="historial-resumen">
          <div className="resumen-card">
            <span className="resumen-card__etiqueta">Total de operaciones</span>
            <strong className="resumen-card__valor">
              {resumen.totalOperations}
            </strong>
          </div>
          <div className="resumen-card">
            <span className="resumen-card__etiqueta">Total gastado (simulado)</span>
            <strong className="resumen-card__valor">
              {formatearPrecio(resumen.totalSpent)}
            </strong>
          </div>
        </div>

        {cargando && <p role="status">Cargando tu historial...</p>}

        {error && (
          <p className="aviso aviso--error" role="alert">
            {error}
          </p>
        )}

        {!cargando && !error && historial.length === 0 && (
          <p className="vacio historial-vacio">
            Aún no registras compras individuales ni contrataciones de membresía.
          </p>
        )}

        {!cargando && !error && historial.length > 0 && (
          <div className="historial-lista">
            {historial.map((op) => {
              const esMembresia = op.operationType === "membresia";
              return (
                <article
                  key={`${op.operationType}-${op.operationId}`}
                  className="historial-item"
                >
                  <div className="historial-item__principal">
                    <div className="historial-item__encabezado">
                      <span
                        className={`insignia ${
                          esMembresia ? "insignia--activa" : "insignia--compra"
                        }`}
                      >
                        {esMembresia ? "Membresía" : "Compra individual"}
                      </span>
                      <span className="historial-item__fecha">
                        {formatearFecha(op.createdAt, true)}
                      </span>
                    </div>
                    <h3 className="historial-item__concepto">{op.concept}</h3>
                    <p className="historial-item__detalle">{op.detail}</p>
                    <p className="historial-item__folio">
                      Referencia: <code>{op.paymentReference}</code>
                    </p>
                  </div>
                  <div className="historial-item__monto">
                    {formatearPrecio(op.amountPaid)}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
