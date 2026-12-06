// Duración de una película ("169 min") o número de temporadas de una serie ("5 temporadas").
export function textoDuracion(item) {
  if (item.tipo === "pelicula") return item.duracion || "Película";
  const temporadas = item.temporadas ?? 1;
  return `${temporadas} ${temporadas === 1 ? "temporada" : "temporadas"}`;
}

// Formato compacto en pesos mexicanos para tarjetas y botones (ej. "$49 MXN" o "$1,399 MXN").
export function formatearPrecio(monto) {
  const numero = Number(monto);
  if (!Number.isFinite(numero)) return "";
  const tieneDecimales = numero % 1 !== 0;
  const formateado = numero.toLocaleString("es-MX", {
    minimumFractionDigits: tieneDecimales ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `$${formateado} MXN`;
}

// Formato legible de fecha en español para membresías e historial.
export function formatearFecha(valorIso, incluirHora = false) {
  if (!valorIso) return "";
  const fecha = new Date(valorIso);
  if (Number.isNaN(fecha.getTime())) return String(valorIso);

  return fecha.toLocaleString("es-MX", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    ...(incluirHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
