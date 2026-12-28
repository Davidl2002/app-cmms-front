import apiClient from './client';
export { downloadOtReportRequest } from './ordenesTrabajo.api';
export { downloadBitacoraReportRequest } from './bitacora.api';

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );

export async function downloadPlanificacionReportRequest(anio, numeroSemana, formato = 'pdf') {
  const ext = formato === 'excel' ? 'xlsx' : 'pdf';
  const endpoint = `/reportes/planificacion/${anio}/${numeroSemana}/${formato === 'excel' ? 'excel' : 'pdf'}`;
  const response = await apiClient.get(endpoint, { responseType: 'blob', timeout: 120000 });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `RM-PSM-01_${anio}_S${String(numeroSemana).padStart(2, '0')}.${ext}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export async function downloadOtLoteReportRequest(otIds = [], formato = 'pdf') {
  const ext = formato === 'excel' ? 'xlsx' : 'pdf';
  const endpoint = formato === 'excel' ? '/reportes/ot/lote/excel' : '/reportes/ot/lote/pdf';
  const response = await apiClient.get(endpoint, {
    params: { ot_ids: otIds.join(',') },
    responseType: 'blob',
    timeout: 120000,
  });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `RM-OTC-01_Lote_${otIds.length}_OTs.${ext}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export async function getReporteTecnicosRequest(params = {}) {
  const { data } = await apiClient.get('/reportes/tecnicos', { params: cleanParams(params) });
  return data;
}

export async function downloadTecnicosReportRequest(params = {}, formato = 'pdf') {
  const ext = formato === 'excel' ? 'xlsx' : 'pdf';
  const endpoint = formato === 'excel' ? '/reportes/tecnicos/excel' : '/reportes/tecnicos/pdf';
  const response = await apiClient.get(endpoint, {
    params: cleanParams(params),
    responseType: 'blob',
    timeout: 120000,
  });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `Reporte_Tecnicos_Horas_Tareas.${ext}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}


export async function getDashboardKpisRequest(params = {}) {
  const { data } = await apiClient.get('/reportes/dashboard-kpis', {
    params: cleanParams(params),
  });
  return data;
}
