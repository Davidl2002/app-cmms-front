import apiClient from './client';

const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );

// ---------- Semanas Operativas ----------
export async function getSemanasRequest(params = {}) {
  const { data } = await apiClient.get('/planificacion/semanas', { params: clean(params) });
  return data;
}

export async function getSemanaPorPeriodoRequest(anio, numeroSemana) {
  const { data } = await apiClient.get(`/planificacion/semanas/periodo/${anio}/${numeroSemana}`);
  return data;
}

export async function createSemanaRequest(payload) {
  const { data } = await apiClient.post('/planificacion/semanas', payload);
  return data;
}

export async function updateSemanaRequest(planificacionId, payload) {
  const { data } = await apiClient.patch(`/planificacion/semanas/${planificacionId}`, payload);
  return data;
}

export async function deleteSemanaRequest(planificacionId) {
  await apiClient.delete(`/planificacion/semanas/${planificacionId}`);
}

// ---------- Tareas Diarias ----------
export async function getMisTareasRequest(params = {}) {
  const { data } = await apiClient.get('/planificacion/mis-tareas', { params: clean(params) });
  return data;
}

export async function createTareaEnSemanaRequest(planificacionId, payload) {
  const { data } = await apiClient.post(`/planificacion/semanas/${planificacionId}/tareas`, payload);
  return data;
}

export async function updateTareaRequest(tareaId, payload) {
  const { data } = await apiClient.patch(`/planificacion/tareas/${tareaId}`, payload);
  return data;
}

export async function updateTareaEstadoRequest(tareaId, estado) {
  const { data } = await apiClient.patch(`/planificacion/tareas/${tareaId}/estado`, { estado });
  return data;
}

export async function pausarTareaRequest(tareaId) {
  const { data } = await apiClient.post(`/planificacion/tareas/${tareaId}/pausar`);
  return data;
}

export async function reanudarTareaRequest(tareaId) {
  const { data } = await apiClient.post(`/planificacion/tareas/${tareaId}/reanudar`);
  return data;
}

export async function deleteTareaRequest(tareaId) {
  await apiClient.delete(`/planificacion/tareas/${tareaId}`);
}
