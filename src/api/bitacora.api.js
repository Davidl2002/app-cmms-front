import apiClient from './client';

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );

export async function getBitacoraRequest(params = {}) {
  const { data } = await apiClient.get('/bitacora', { params: cleanParams(params) });
  return data;
}

export async function getMisRegistrosBitacoraRequest(params = {}) {
  const { data } = await apiClient.get('/bitacora/mis-registros', {
    params: cleanParams(params),
  });
  return data;
}

export async function getBitacoraDetalleRequest(bitacoraId) {
  const { data } = await apiClient.get(`/bitacora/${bitacoraId}`);
  return data;
}

export async function createBitacoraRequest(payload) {
  const { data } = await apiClient.post('/bitacora', payload);
  return data;
}

export async function updateBitacoraRequest(bitacoraId, payload) {
  const { data } = await apiClient.patch(`/bitacora/${bitacoraId}`, payload);
  return data;
}

export async function deleteBitacoraRequest(bitacoraId) {
  await apiClient.delete(`/bitacora/${bitacoraId}`);
}

export async function uploadBitacoraEvidenciaRequest(bitacoraId, formData) {
  const { data } = await apiClient.post(`/bitacora/${bitacoraId}/evidencias`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function deleteBitacoraEvidenciaRequest(bitacoraId, evidenciaId) {
  await apiClient.delete(`/bitacora/${bitacoraId}/evidencias/${evidenciaId}`);
}

export async function generarOtDesdeBitacoraRequest(bitacoraId, payload = {}) {
  const { data } = await apiClient.post(`/bitacora/${bitacoraId}/generar-ot`, payload);
  return data;
}

export async function iniciarBitacoraRequest(bitacoraId) {
  const { data } = await apiClient.post(`/bitacora/${bitacoraId}/iniciar`);
  return data;
}

export async function pausarBitacoraRequest(bitacoraId) {
  const { data } = await apiClient.post(`/bitacora/${bitacoraId}/pausar`);
  return data;
}

export async function reanudarBitacoraRequest(bitacoraId) {
  const { data } = await apiClient.post(`/bitacora/${bitacoraId}/reanudar`);
  return data;
}

export async function completarBitacoraRequest(bitacoraId) {
  const { data } = await apiClient.post(`/bitacora/${bitacoraId}/completar`);
  return data;
}

export async function downloadBitacoraReportRequest(params = {}, formato = 'pdf') {
  const ext = formato === 'excel' ? 'xlsx' : 'pdf';
  const endpoint = formato === 'excel' ? '/reportes/bitacora/excel' : '/reportes/bitacora/pdf';
  const response = await apiClient.get(endpoint, {
    params: cleanParams(params),
    responseType: 'blob',
    timeout: 120000,
  });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `RM-BTM-01_Bitacora.${ext}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
