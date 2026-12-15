import apiClient from './client';

const clean = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );

// ---------- Catálogos ----------
export async function getUbicacionesRequest(params = {}) {
  const { data } = await apiClient.get('/ubicaciones', {
    params: clean({ page_size: 200, ...params }),
  });
  return data;
}

export async function getCategoriasRequest(params = {}) {
  const { data } = await apiClient.get('/categorias-activo', {
    params: clean({ page_size: 200, ...params }),
  });
  return data;
}

// ---------- Activos ----------
export async function getActivosRequest(params = {}) {
  const { data } = await apiClient.get('/activos', { params: clean(params) });
  return data;
}

export async function createActivoRequest(payload) {
  const { data } = await apiClient.post('/activos', payload);
  return data;
}

export async function updateActivoRequest(id, payload) {
  const { data } = await apiClient.patch(`/activos/${id}`, payload);
  return data;
}

export async function deleteActivoRequest(id) {
  await apiClient.delete(`/activos/${id}`);
}

// ---------- Plan Maestro ----------
export async function getPlanMaestroRequest(params = {}) {
  const { data } = await apiClient.get('/plan-maestro', { params: clean(params) });
  return data;
}

export async function getGruposOtRequest(params = {}) {
  const { data } = await apiClient.get('/plan-maestro/grupos-ot', { params: clean(params) });
  return data;
}

export async function createPlanMaestroRequest(payload) {
  const { data } = await apiClient.post('/plan-maestro', payload);
  return data;
}

export async function updatePlanMaestroRequest(id, payload) {
  const { data } = await apiClient.patch(`/plan-maestro/${id}`, payload);
  return data;
}

export async function deletePlanMaestroRequest(id) {
  await apiClient.delete(`/plan-maestro/${id}`);
}
