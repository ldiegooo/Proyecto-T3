import { useEffect, useState } from "react";
import { loginUser, registerUser } from "../services/api";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthModal({
  modoInicial = "login",
  mensajeContexto = "",
  onAutenticado,
  onCerrar,
}) {
  const [modo, setModo] = useState(modoInicial); // "login" | "registro"
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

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

  const cambiarModo = (nuevoModo) => {
    setModo(nuevoModo);
    setError("");
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setError("");

    const correoLimpio = email.trim().toLowerCase();
    const nombreLimpio = fullName.trim();

    if (modo === "registro" && nombreLimpio.length < 2) {
      setError("Ingresa tu nombre completo (mínimo 2 caracteres).");
      return;
    }

    if (!EMAIL_REGEX.test(correoLimpio)) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }

    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setEnviando(true);
    try {
      const respuesta =
        modo === "registro"
          ? await registerUser({
              fullName: nombreLimpio,
              email: correoLimpio,
              password,
            })
          : await loginUser({
              email: correoLimpio,
              password,
            });

      onAutenticado(respuesta);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No fue posible procesar la autenticación."
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="modal" onClick={onCerrar}>
      <div
        className="modal__caja modal__caja--columna modal__caja--angosta"
        role="dialog"
        aria-modal="true"
        aria-label={modo === "login" ? "Iniciar sesión" : "Crear cuenta"}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal__cerrar" onClick={onCerrar} aria-label="Cerrar">
          ✕
        </button>

        <h2 className="modal__titulo">
          {modo === "login" ? "Bienvenido a PonyCine" : "Crea tu cuenta"}
        </h2>

        {mensajeContexto && (
          <p className="aviso aviso--info">{mensajeContexto}</p>
        )}

        <div className="tabs" role="tablist" aria-label="Opciones de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={modo === "login"}
            className={`chip ${modo === "login" ? "chip--activo" : ""}`}
            onClick={() => cambiarModo("login")}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modo === "registro"}
            className={`chip ${modo === "registro" ? "chip--activo" : ""}`}
            onClick={() => cambiarModo("registro")}
          >
            Crear cuenta
          </button>
        </div>

        <form className="form-auth" onSubmit={manejarEnvio} noValidate>
          {modo === "registro" && (
            <label className="campo">
              <span className="campo__etiqueta">Nombre completo</span>
              <input
                className="campo__input"
                type="text"
                placeholder="Ej. Ana López"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                required
              />
            </label>
          )}

          <label className="campo">
            <span className="campo__etiqueta">Correo electrónico</span>
            <input
              className="campo__input"
              type="email"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <label className="campo">
            <span className="campo__etiqueta">Contraseña</span>
            <input
              className="campo__input"
              type="password"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                modo === "registro" ? "new-password" : "current-password"
              }
              required
            />
          </label>

          {error && (
            <p className="aviso aviso--error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn--primario form-auth__submit"
            disabled={enviando}
          >
            {enviando
              ? "Procesando..."
              : modo === "login"
                ? "Entrar a PonyCine"
                : "Registrarme"}
          </button>
        </form>
      </div>
    </div>
  );
}
