import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'cmms_andes_token';
export const USER_STORAGE_KEY = 'cmms_andes_user';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

function deriveWsUrl(apiUrl) {
  try {
    const u = new URL(apiUrl);
    const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    const basePath = u.pathname.replace(/\/+$/, '');
    return `${wsProto}//${u.host}${basePath}/ws`;
  } catch {
    return 'ws://localhost:8000/api/v1/ws';
  }
}

export const WS_BASE_URL =
  import.meta.env.VITE_WS_URL || deriveWsUrl(API_BASE_URL);

export function getStorageFallbackUrl(fotoKey) {
  if (!fotoKey) return '';
  const token = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  return `${API_BASE_URL}/storage/archivo?key=${encodeURIComponent(fotoKey)}&token=${encodeURIComponent(token)}`;
}

export function handleEvidenceImgError(fotoKey) {
  return (e) => {
    const img = e.currentTarget;
    if (!fotoKey || img.dataset.fallbackApplied === '1') return;
    img.dataset.fallbackApplied = '1';
    img.src = getStorageFallbackUrl(fotoKey);
  };
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/token');

    if (error.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        if (text) {
          error.response.data = JSON.parse(text);
        }
      } catch {
        // Ignorar si el Blob no contiene JSON válido
      }
    }

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('cmms:unauthorized'));
    }
    return Promise.reject(error);
  }
);

/**
 * Extrae mensajes legibles en español desde errores de FastAPI / Pydantic o de red.
 */
export function extractApiError(error, fallback = 'Ocurrió un error al comunicarse con el servidor.') {
  if (!error.response) {
    if (error.code === 'ECONNABORTED' || String(error.message || '').toLowerCase().includes('timeout')) {
      return 'La solicitud tardó demasiado en responder (tiempo de espera agotado). Intenta nuevamente.';
    }
    return `No se pudo conectar con el servidor API (${API_BASE_URL}).`;
  }
  const detail = error.response.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = item.loc?.[item.loc.length - 1];
        const msg = item.msg || 'Valor inválido';
        return field ? `${field}: ${msg}` : msg;
      })
      .join(' | ');
  }
  if (error.response.status === 404) {
    return 'Recurso o endpoint no encontrado en el servidor (404). Verifica que el backend esté actualizado.';
  }
  return fallback;
}

export default apiClient;
