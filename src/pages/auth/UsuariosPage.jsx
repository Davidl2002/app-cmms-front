import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  KeyRound,
  Loader2,
  Power,
  RefreshCw,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  createUsuarioRequest,
  getUsuariosRequest,
  updateUsuarioEstadoRequest,
  updateUsuarioPasswordRequest,
  updateUsuarioRequest,
} from '../../api/auth.api';
import { extractApiError } from '../../api/client';
import Combobox from '../../components/ui/Combobox';
import Modal from '../../components/ui/Modal';
import RoleBadge from '../../components/ui/RoleBadge';
import { useAuth } from '../../context/AuthContext';
import { ESPECIALIDADES_SUGERIDAS, ROLE_LABELS, ROLES } from '../../utils/roles';

const INITIAL_FORM = {
  nombre_completo: '',
  email: '',
  password: '',
  rol: ROLES.TECNICO,
  codigo_tecnico: '',
  especialidad: '',
  activo: true,
};

export default function UsuariosPage() {
  const { user: currentUser } = useAuth();

  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filtros
  const [search, setSearch] = useState('');
  const [filterRol, setFilterRol] = useState('');
  const [filterActivo, setFilterActivo] = useState('');

  // Modal Crear / Editar
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Modal Cambio de Contraseña
  const [pwdModalUser, setPwdModalUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState('');

  const loadUsuarios = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.q = search.trim();
      if (filterRol) params.rol = filterRol;
      if (filterActivo !== '') params.activo = filterActivo === 'true';

      const data = await getUsuariosRequest(params);
      setUsuarios(data);
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cargar el listado de usuarios.'));
    } finally {
      setLoading(false);
    }
  }, [search, filterRol, filterActivo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsuarios();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadUsuarios]);

  const showTemporaryFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData(INITIAL_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      nombre_completo: u.nombre_completo || '',
      email: u.email || '',
      password: '',
      rol: u.rol,
      codigo_tecnico: u.codigo_tecnico || '',
      especialidad: u.especialidad || '',
      activo: u.activo,
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      if (editingUser) {
        const payload = {
          nombre_completo: formData.nombre_completo.trim(),
          email: formData.email.trim(),
          rol: formData.rol,
          codigo_tecnico: formData.codigo_tecnico.trim() || null,
          especialidad: formData.especialidad.trim() || null,
          activo: formData.activo,
        };
        await updateUsuarioRequest(editingUser.id, payload);
        showTemporaryFeedback(`Usuario "${payload.nombre_completo}" actualizado correctamente.`);
      } else {
        const payload = {
          nombre_completo: formData.nombre_completo.trim(),
          email: formData.email.trim(),
          password: formData.password,
          rol: formData.rol,
          codigo_tecnico: formData.codigo_tecnico.trim() || null,
          especialidad: formData.especialidad.trim() || null,
          activo: formData.activo,
        };
        await createUsuarioRequest(payload);
        showTemporaryFeedback(`Usuario "${payload.nombre_completo}" creado exitosamente.`);
      }
      setFormOpen(false);
      loadUsuarios();
    } catch (err) {
      setFormError(extractApiError(err, 'No se pudo guardar el usuario.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEstado = async (u) => {
    if (u.id === currentUser?.id) return;
    setError('');
    try {
      const updated = await updateUsuarioEstadoRequest(u.id, !u.activo);
      showTemporaryFeedback(
        `Cuenta de "${updated.nombre_completo}" ${updated.activo ? 'activada' : 'desactivada'}.`
      );
      loadUsuarios();
    } catch (err) {
      setError(extractApiError(err, 'No se pudo cambiar el estado del usuario.'));
    }
  };

  const openPasswordModal = (u) => {
    setPwdModalUser(u);
    setNewPassword('');
    setConfirmPassword('');
    setPwdError('');
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    if (newPassword.length < 8) {
      setPwdError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('Las contraseñas no coinciden.');
      return;
    }

    setPwdSaving(true);
    try {
      await updateUsuarioPasswordRequest(pwdModalUser.id, newPassword);
      setPwdModalUser(null);
      showTemporaryFeedback(`Contraseña actualizada para "${pwdModalUser.nombre_completo}".`);
    } catch (err) {
      setPwdError(extractApiError(err, 'No se pudo actualizar la contraseña.'));
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Encabezado y botón Nuevo Usuario */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Administración de Usuarios</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Control de cuentas, códigos de técnico (T1–Tn), especialidades y accesos al CMMS.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold shadow-sm transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Nuevo Usuario
        </button>
      </div>

      {/* Avisos de éxito o error */}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2.5 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2.5 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Barra de búsqueda y filtros */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, correo o código (ej. T1)..."
            className="w-full min-h-10.5 pl-10 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D91E1E]"
          />
        </div>

        <div className="sm:col-span-3">
          <Combobox
            placeholder="Todos los roles"
            value={filterRol}
            onChange={setFilterRol}
            options={Object.values(ROLES).map((r) => ({
              value: r,
              label: `${ROLE_LABELS[r]} (${r})`,
            }))}
          />
        </div>

        <div className="sm:col-span-2">
          <select
            value={filterActivo}
            onChange={(e) => setFilterActivo(e.target.value)}
            className="w-full min-h-10.5 px-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D91E1E]"
          >
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
        </div>

        <div className="sm:col-span-1 flex">
          <button
            type="button"
            onClick={loadUsuarios}
            title="Recargar listado"
            className="w-full min-h-10.5 flex items-center justify-center rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-600"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Estado de carga */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#D91E1E]" />
          <span className="text-sm font-medium">Cargando cuentas de personal...</span>
        </div>
      ) : usuarios.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No se encontraron usuarios con los filtros seleccionados.
        </div>
      ) : (
        <>
          {/* Vista Móvil (Tarjetas táctiles) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {usuarios.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className={`bg-white rounded-2xl border p-4 shadow-xs space-y-3 ${
                    u.activo ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {u.codigo_tecnico && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white text-xs font-mono font-bold">
                            {u.codigo_tecnico}
                          </span>
                        )}
                        <p className="font-bold text-slate-900 truncate">{u.nombre_completo}</p>
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{u.email}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        u.activo
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <RoleBadge rol={u.rol} showFullLabel />
                    {u.especialidad && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {u.especialidad}
                      </span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="min-h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => openPasswordModal(u)}
                      className="min-h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Clave
                    </button>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => handleToggleEstado(u)}
                      className={`min-h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 ${
                        u.activo
                          ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {u.activo ? 'Baja' : 'Alta'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Vista Escritorio (Tabla) */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Código</th>
                  <th className="py-3.5 px-4">Nombre y Correo</th>
                  <th className="py-3.5 px-4">Rol</th>
                  <th className="py-3.5 px-4">Especialidad</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {usuarios.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr
                      key={u.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !u.activo ? 'bg-slate-50/50 text-slate-500' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-xs">
                        {u.codigo_tecnico ? (
                          <span className="px-2.5 py-1 rounded-md bg-slate-800 text-white">
                            {u.codigo_tecnico}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{u.nombre_completo}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <RoleBadge rol={u.rol} showFullLabel />
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                        {u.especialidad || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.activo
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {u.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => openPasswordModal(u)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Clave
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleEstado(u)}
                            title={
                              isSelf
                                ? 'No puedes desactivar tu propia cuenta activa'
                                : u.activo
                                ? 'Desactivar acceso'
                                : 'Reactivar acceso'
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 ${
                              u.activo
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {u.activo ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal Crear / Editar Usuario */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingUser ? 'Editar Usuario' : 'Registrar Nuevo Usuario'}
        subtitle="Configura el rol, código de técnico y especialidad operativa."
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nombre Completo *</label>
            <input
              type="text"
              required
              minLength={2}
              value={formData.nombre_completo}
              onChange={(e) => setFormData({ ...formData, nombre_completo: e.target.value })}
              placeholder="Ej. Carlos Mendoza"
              className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Correo Institucional *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="carlos.mendoza@andesfoods.ec"
              className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          {!editingUser && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contraseña Inicial * (mín. 8 caracteres)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="••••••••••••"
                className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Rol del Sistema *</label>
              <select
                value={formData.rol}
                onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
                disabled={editingUser?.id === currentUser?.id}
                className="w-full min-h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white disabled:bg-slate-100"
              >
                {Object.values(ROLES).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Código Técnico
              </label>
              {!editingUser && formData.rol === ROLES.TECNICO ? (
                <div className="min-h-11 px-3.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 flex items-center text-xs font-mono font-bold text-zinc-500">
                  Autonumérico (T2, T3...)
                </div>
              ) : (
                <input
                  type="text"
                  maxLength={15}
                  value={formData.codigo_tecnico}
                  onChange={(e) =>
                    setFormData({ ...formData, codigo_tecnico: e.target.value.toUpperCase() })
                  }
                  placeholder="Opcional"
                  className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#D91E1E]"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Especialidad (opcional)
            </label>
            <input
              type="text"
              list="especialidades-list"
              maxLength={50}
              value={formData.especialidad}
              onChange={(e) => setFormData({ ...formData, especialidad: e.target.value })}
              placeholder="Ej. MECANICO, ELECTRICO, OPERATIVO..."
              className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            <datalist id="especialidades-list">
              {ESPECIALIDADES_SUGERIDAS.map((esp) => (
                <option key={esp} value={esp} />
              ))}
            </datalist>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-10.5 px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-10.5 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingUser ? 'Guardar Cambios' : 'Crear Usuario'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Cambio de Contraseña */}
      <Modal
        isOpen={Boolean(pwdModalUser)}
        onClose={() => setPwdModalUser(null)}
        title="Cambiar Contraseña"
        subtitle={pwdModalUser ? `Cuenta: ${pwdModalUser.nombre_completo} (${pwdModalUser.email})` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSavePassword} className="space-y-4">
          {pwdError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {pwdError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nueva Contraseña * (mín. 8 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Confirmar Contraseña *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPwdModalUser(null)}
              className="min-h-10.5 px-4 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pwdSaving}
              className="min-h-10.5 px-5 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
            >
              {pwdSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Actualizar Clave
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
