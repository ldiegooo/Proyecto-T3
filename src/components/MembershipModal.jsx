import { useEffect, useState } from "react";
import { fetchMembershipPlans, subscribeMembership } from "../services/api";
import { formatearFecha, formatearPrecio } from "../utils/formato";

export default function MembershipModal({
  planesIniciales = [],
  usuario,
  membresiaActiva,
  onRequerirAuth,
  onMembresiaContratada,
  onCerrar,
}) {
  const [planes, setPlanes] = useState(planesIniciales);
  const [cargandoPlanes, setCargandoPlanes] = useState(
    planesIniciales.length === 0
  );
  const [contratandoCodigo, setContratandoCodigo] = useState("");
  const [reciboMembresia, setReciboMembresia] = useState(null);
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
    if (planesIniciales.length > 0) {
      setPlanes(planesIniciales);
      setCargandoPlanes(false);
      return;
    }

    let cancelado = false;
    async function cargar() {
      setCargandoPlanes(true);
      try {
        const lista = await fetchMembershipPlans();
        if (!cancelado && Array.isArray(lista)) {
          setPlanes(lista);
        }
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar los planes de membresía."
          );
        }
      } finally {
        if (!cancelado) setCargandoPlanes(false);
      }
    }

    cargar();
    return () => {
      cancelado = true;
    };
  }, [planesIniciales]);

  const manejarSuscripcion = async (plan) => {
    setError("");

    if (!usuario) {
      onRequerirAuth(
        `Inicia sesión o crea tu cuenta para contratar ${plan.name}.`
      );
      return;
    }

    setContratandoCodigo(plan.code);
    try {
      const activada = await subscribeMembership(plan.code);
      setReciboMembresia(activada);
      if (onMembresiaContratada) {
        onMembresiaContratada(activada);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No fue posible procesar la suscripción."
      );
    } finally {
      setContratandoCodigo("");
    }
  };

  return (
    <div className="modal" onClick={onCerrar}>
      <div
        className="modal__caja modal__caja--columna modal__caja--ancha"
        role="dialog"
        aria-modal="true"
        aria-label="Planes de membresía PonyCine"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal__cerrar" onClick={onCerrar} aria-label="Cerrar">
          ✕
        </button>

        <h2 className="modal__titulo">Membresías PonyCine</h2>
        <p className="modal__meta">
          Suscríbete con pago simulado para disfrutar acceso ilimitado a todas las
          películas y series del catálogo.
        </p>

        {membresiaActiva && (
          <div className="aviso aviso--membresia" role="status">
            <strong>★ Membresía vigente: {membresiaActiva.planName}</strong>
            <span>
              Activa hasta el{" "}
              <strong>{formatearFecha(membresiaActiva.endsAt)}</strong> · Folio:{" "}
              <code>{membresiaActiva.paymentReference}</code>
            </span>
          </div>
        )}

        {reciboMembresia && (
          <div className="aviso aviso--exito" role="status">
            <strong>¡Suscripción activada con éxito!</strong>
            <span>
              Plan: {reciboMembresia.planName} · Monto:{" "}
              {formatearPrecio(reciboMembresia.amountPaid)} · Folio:{" "}
              <code>{reciboMembresia.paymentReference}</code>
            </span>
          </div>
        )}

        {error && (
          <p className="aviso aviso--error" role="alert">
            {error}
          </p>
        )}

        {cargandoPlanes ? (
          <p role="status">Cargando planes disponibles...</p>
        ) : (
          <div className="planes-grid">
            {planes.map((plan) => {
              const esAnual = plan.code === "anual";
              const esPlanActual =
                membresiaActiva &&
                (membresiaActiva.planCode === plan.code ||
                  membresiaActiva.billingPeriod === plan.billingPeriod);

              return (
                <section
                  key={plan.id}
                  className={`plan-card ${esAnual ? "plan-card--destacado" : ""}`}
                >
                  <div className="plan-card__cabecera">
                    <span className="hero__etiqueta">
                      {esAnual ? "Mejor valor · 365 días" : "Flexible · 30 días"}
                    </span>
                    <h3 className="plan-card__nombre">{plan.name}</h3>
                    <p className="plan-card__precio">
                      {formatearPrecio(plan.price)}
                      <span className="plan-card__periodo">
                        {" "}
                        / {plan.billingPeriod}
                      </span>
                    </p>
                  </div>

                  <p className="plan-card__desc">{plan.description}</p>

                  <button
                    type="button"
                    className={`btn ${esPlanActual ? "btn--adquirido" : "btn--primario"}`}
                    disabled={Boolean(membresiaActiva) || Boolean(contratandoCodigo)}
                    onClick={() => manejarSuscripcion(plan)}
                  >
                    {esPlanActual
                      ? "✓ Plan activo actualmente"
                      : membresiaActiva
                        ? "Ya cuentas con membresía vigente"
                        : contratandoCodigo === plan.code
                          ? "Activando..."
                          : "Contratar plan"}
                  </button>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
