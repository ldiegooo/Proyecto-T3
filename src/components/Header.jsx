export default function Header({
  usuario,
  membresiaActiva,
  onAbrirAuth,
  onAbrirMembresias,
  onAbrirHistorial,
  onCerrarSesion,
}) {
  const etiquetaPlan = membresiaActiva
    ? membresiaActiva.billingPeriod === "anual" || membresiaActiva.planCode === "anual"
      ? "Plan Anual"
      : "Plan Mensual"
    : "";

  return (
    <header className="header">
      {/* El h1 conserva el nombre para lectores de pantalla; visualmente se ve el logo. */}
      <h1 className="logo">
        <img
          className="logo__img"
          src={`${import.meta.env.BASE_URL}logo.png`}
          alt="PonyCine"
        />
      </h1>

      <nav className="header__acciones" aria-label="Cuenta y servicios">
        {!usuario ? (
          <>
            <button
              type="button"
              className="btn btn--compacto"
              onClick={onAbrirMembresias}
            >
              Membresías
            </button>
            <button
              type="button"
              className="btn btn--primario btn--compacto"
              onClick={onAbrirAuth}
            >
              Iniciar sesión / Registrarse
            </button>
          </>
        ) : (
          <>
            <div className="header__usuario">
              <span className="header__nombre">{usuario.fullName}</span>
              {etiquetaPlan && (
                <span className="insignia insignia--activa" title="Membresía activa">
                  ★ {etiquetaPlan}
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn--compacto"
              onClick={onAbrirMembresias}
            >
              Membresías
            </button>
            <button
              type="button"
              className="btn btn--compacto"
              onClick={onAbrirHistorial}
            >
              Mi Historial
            </button>
            <button
              type="button"
              className="btn btn--compacto btn--suave"
              onClick={onCerrarSesion}
            >
              Cerrar sesión
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
