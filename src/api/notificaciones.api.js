import apiClient from './client';

export async function getNotificacionesRequest(params = {}) {
  const { data } = await apiClient.get('/notificaciones', { params });
  return data;
}

export async function marcarNotificacionLeidaRequest(notificacionId) {
  const { data } = await apiClient.patch(`/notificaciones/${notificacionId}/leer`);
  return data;
}

export async function marcarTodasLeidasRequest() {
  const { data } = await apiClient.post('/notificaciones/leer-todas');
  return data;
}

export async function limpiarNotificacionesRequest() {
  await apiClient.delete('/notificaciones');
}
