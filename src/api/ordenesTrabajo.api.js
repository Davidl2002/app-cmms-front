import apiClient from './client';

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );

export async function getOrdenesTrabajoRequest(params = {}) {
  const { data } = await apiClient.get('/ot', { params: cleanParams(params) });
  return data;
}

export async function getMisOtsRequest(params = {}) {
  const { data } = await apiClient.get('/ot/mis-ots', { params: cleanParams(params) });
  return data;
}

export async function getOrdenTrabajoDetalleRequest(otId) {
  const { data } = await apiClient.get(`/ot/${otId}`);
  return data;
}

export async function createOrdenTrabajoRequest(payload) {
  const { data } = await apiClient.post('/ot', payload);
  return data;
}

export async function updateOrdenTrabajoRequest(otId, payload) {
  const { data } = await apiClient.patch(`/ot/${otId}`, payload);
  return data;
}

export async function deleteOrdenTrabajoRequest(otId) {
  await apiClient.delete(`/ot/${otId}`);
}

export async function addChecklistItemRequest(otId, payload) {
  const { data } = await apiClient.post(`/ot/${otId}/checklist`, payload);
  return data;
}

export async function updateChecklistItemRequest(otId, itemId, payload) {
  const { data } = await apiClient.patch(`/ot/${otId}/checklist/${itemId}`, payload);
  return data;
}

export async function deleteChecklistItemRequest(otId, itemId) {
  await apiClient.delete(`/ot/${otId}/checklist/${itemId}`);
}

export async function getTareasAsignadasEnOtRequest() {
  const { data } = await apiClient.get('/ot/tareas-asignadas');
  return data;
}

export async function downloadOtReportRequest(otId, formato = 'pdf', codigoOt = 'OT') {
  const ext = formato === 'excel' ? 'xlsx' : 'pdf';
  const endpoint = formato === 'excel' ? `/reportes/ot/${otId}/excel` : `/reportes/ot/${otId}/pdf`;
  const response = await apiClient.get(endpoint, { responseType: 'blob', timeout: 120000 });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `RM-OTC-01_${codigoOt}.${ext}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export async function uploadEvidenciaRequest(otId, formData) {
  const { data } = await apiClient.post(`/ot/${otId}/evidencias`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function deleteEvidenciaRequest(otId, evidenciaId) {
  await apiClient.delete(`/ot/${otId}/evidencias/${evidenciaId}`);
}

export async function iniciarOtRequest(otId) {
  const { data } = await apiClient.post(`/ot/${otId}/iniciar`);
  return data;
}

export async function enviarAprobacionOtRequest(otId, payload = {}) {
  const { data } = await apiClient.post(`/ot/${otId}/enviar-aprobacion`, payload);
  return data;
}

export async function aprobarOtRequest(otId, payload = {}) {
  const { data } = await apiClient.post(`/ot/${otId}/aprobar`, payload);
  return data;
}

export async function verificarOtRequest(otId, payload = {}) {
  const { data } = await apiClient.post(`/ot/${otId}/verificar`, payload);
  return data;
}

export async function observarOtRequest(otId, motivo) {
  const { data } = await apiClient.post(`/ot/${otId}/observar`, { motivo });
  return data;
}

export async function reabrirOtRequest(otId, motivo = 'Reabierta por Jefatura de Mantenimiento para edición.') {
  const { data } = await apiClient.post(`/ot/${otId}/reabrir`, { motivo });
  return data;
}

export async function getPlanificacionTareasRangeRequest(params = {}) {
  const { data } = await apiClient.get('/planificacion/tareas', {
    params: cleanParams(params),
  });
  return data;
}
