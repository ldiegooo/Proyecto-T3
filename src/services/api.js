const TOKEN_STORAGE_KEY = "ponycine_token";

/**
 * Error HTTP enriquecido con código de estado para manejo fino en componentes React
 * (por ejemplo, distinguir 401 sesión expirada o 503 TMDB sin configurar).
 */
export class ApiError extends Error {
  constructor(message, status, payload = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Si el navegador restringe localStorage, la sesión permanece en memoria
  }
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignorar fallo de almacenamiento
  }
}

/**
 * Cliente HTTP centralizado basado en fetch() nativo.
 * Adjunta automáticamente Authorization: Bearer <token> si existe sesión activa.
 */
async function apiRequest(path, { method = "GET", body, headers = {} } = {}) {
  const token = getStoredToken();
  const requestHeaders = { ...headers };

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const response = await fetch(path, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const serverMessage =
      data?.error || `Error en la solicitud (${response.status}).`;
    throw new ApiError(serverMessage, response.status, data);
  }

  return data;
}

// ==================== Autenticación ====================

export async function registerUser({ fullName, email, password }) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: { fullName, email, password },
  });
}

export async function loginUser({ email, password }) {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function fetchCurrentUser() {
  return apiRequest("/api/auth/me");
}

// ==================== Catálogo y TMDB ====================

export async function fetchGenres() {
  return apiRequest("/api/generos");
}

export async function fetchTitles({ busqueda, tipo, genero } = {}) {
  const params = new URLSearchParams();
  if (busqueda && busqueda.trim()) params.set("busqueda", busqueda.trim());
  if (tipo && tipo !== "todos") params.set("tipo", tipo);
  if (genero && genero !== "todos") params.set("genero", genero);

  const qs = params.toString();
  return apiRequest(`/api/titulos${qs ? `?${qs}` : ""}`);
}

export async function fetchTitleDetail(id) {
  return apiRequest(`/api/titulos/${encodeURIComponent(id)}`);
}

export async function searchTmdb(q, tipo = "todos") {
  const params = new URLSearchParams({ q: q.trim() });
  if (tipo && tipo !== "todos") {
    params.set("tipo", tipo);
  }
  return apiRequest(`/api/tmdb/search?${params.toString()}`);
}

export async function importTmdbTitle({ externalId, tipo }) {
  return apiRequest("/api/tmdb/import", {
    method: "POST",
    body: { externalId, tipo },
  });
}

// ==================== Compras, Membresías e Historial ====================

export async function purchaseTitle(catalogItemId) {
  return apiRequest("/api/purchases", {
    method: "POST",
    body: { catalogItemId },
  });
}

export async function fetchMyPurchasedItems() {
  return apiRequest("/api/purchases/my-items");
}

export async function fetchMembershipPlans() {
  return apiRequest("/api/memberships/plans");
}

export async function fetchMyMembership() {
  return apiRequest("/api/memberships/me");
}

export async function subscribeMembership(planCode) {
  return apiRequest("/api/memberships/subscribe", {
    method: "POST",
    body: { planCode },
  });
}

export async function fetchUserHistory() {
  return apiRequest("/api/history");
}
