import apiClient from './client';

export async function getHealthRequest() {
  const { data } = await apiClient.get('/health');
  return data;
}

export async function loginRequest(email, password) {
  const { data } = await apiClient.post('/auth/login', { email, password });
  return data;
}

export async function getMeRequest() {
  const { data } = await apiClient.get('/auth/me');
  return data;
}

export async function getTecnicosActivosRequest() {
  const { data } = await apiClient.get('/usuarios/tecnicos');
  return data;
}

export async function getUsuariosRequest(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await apiClient.get('/usuarios', { params: cleanParams });
  return data;
}

export async function createUsuarioRequest(payload) {
  const { data } = await apiClient.post('/usuarios', payload);
  return data;
}

export async function updateUsuarioRequest(usuarioId, payload) {
  const { data } = await apiClient.patch(`/usuarios/${usuarioId}`, payload);
  return data;
}

export async function updateUsuarioPasswordRequest(usuarioId, newPassword) {
  const { data } = await apiClient.patch(`/usuarios/${usuarioId}/password`, {
    new_password: newPassword,
  });
  return data;
}

export async function updateUsuarioEstadoRequest(usuarioId, activo) {
  const { data } = await apiClient.patch(`/usuarios/${usuarioId}/estado`, {
    activo,
  });
  return data;
}
