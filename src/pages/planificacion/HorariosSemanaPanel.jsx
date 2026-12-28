import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Copy, Loader2, Save, Trash2 } from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  deleteHorarioTecnicoRequest,
  getHorariosTecnicosRequest,
  upsertHorariosLoteRequest,
} from '../../api/planificacion.api';
import Modal from '../../components/ui/Modal';
import { inputClass, labelClass } from '../../utils/activos';
import { showErrorAlert, showSuccessAlert } from '../../utils/alerts';
import { buildDateRange, formatShortDay } from '../../utils/planificacion';

const PRESETS = [
  { label: 'Mañana (07:00 - 16:00)', turno: 'Mañana', inicio: '07:00', fin: '16:00', descanso: false },
  { label: 'Diurno (08:00 - 17:00)', turno: 'Diurno', inicio: '08:00', fin: '17:00', descanso: false },
  { label: 'Tarde (14:00 - 22:00)', turno: 'Tarde', inicio: '14:00', fin: '22:00', descanso: false },
  { label: 'Noche (22:00 - 06:00)', turno: 'Noche', inicio: '22:00', fin: '06:00', descanso: false },
  { label: 'Descanso / Libre', turno: 'Descanso', inicio: '', fin: '', descanso: true },
];

const fmtTime = (t) => (t ? String(t).slice(0, 5) : '');

export default function HorariosSemanaPanel({ semana, tecnicos = [] }) {
  const days = useMemo(
    () => buildDateRange(semana?.fecha_inicio, semana?.fecha_fin),
    [semana?.fecha_inicio, semana?.fecha_fin]
  );
  const [horarios, setHorarios] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Modal de edición de celda (usuario + fecha)
  const [editingCell, setEditingCell] = useState(null); // { tecnico, fecha, existing }
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaFin, setHoraFin] = useState('17:00');
  const [turnoNombre, setTurnoNombre] = useState('Diurno');
  const [esDescanso, setEsDescanso] = useState(false);
  const [observacion, setObservacion] = useState('');

  const loadHorarios = useCallback(async () => {
    if (!semana?.fecha_inicio || !semana?.fecha_fin) return;
    setLoading(true);
    try {
      const list = await getHorariosTecnicosRequest({
        fecha_desde: semana.fecha_inicio,
        fecha_hasta: semana.fecha_fin,
      });
      setHorarios(list || []);
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudieron cargar los horarios de trabajo.'));
    } finally {
      setLoading(false);
    }
  }, [semana?.fecha_inicio, semana?.fecha_fin]);

  useEffect(() => {
    loadHorarios();
  }, [loadHorarios]);

  const horarioMap = useMemo(() => {
    const map = {};
    for (const h of horarios) {
      map[`${h.usuario_id}_${h.fecha}`] = h;
    }
    return map;
  }, [horarios]);

  const openCellEditor = (tecnico, fecha) => {
    const existing = horarioMap[`${tecnico.id}_${fecha}`] || null;
    setEditingCell({ tecnico, fecha, existing });
    setEsDescanso(Boolean(existing?.es_descanso));
    setHoraInicio(fmtTime(existing?.hora_inicio) || '08:00');
    setHoraFin(fmtTime(existing?.hora_fin) || '17:00');
    setTurnoNombre(existing?.turno_nombre || 'Diurno');
    setObservacion(existing?.observacion || '');
  };

  const applyPreset = (p) => {
    setEsDescanso(p.descanso);
    setTurnoNombre(p.turno);
    setHoraInicio(p.inicio);
    setHoraFin(p.fin);
  };

  const handleSaveCell = async (applyMonToFri = false) => {
    if (!editingCell) return;
    if (!esDescanso && (!horaInicio || !horaFin)) {
      showErrorAlert('Debes indicar hora de inicio y hora de fin, o marcar como Descanso.');
      return;
    }
    setSaving(true);
    try {
      const targetDates = applyMonToFri ? days.slice(0, 5) : [editingCell.fecha];
      const items = targetDates.map((d) => ({
        usuario_id: editingCell.tecnico.id,
        fecha: d,
        hora_inicio: esDescanso ? null : `${horaInicio}:00`,
        hora_fin: esDescanso ? null : `${horaFin}:00`,
        turno_nombre: turnoNombre.trim() || null,
        es_descanso: esDescanso,
        observacion: observacion.trim() || null,
      }));
      await upsertHorariosLoteRequest(items);
      showSuccessAlert(
        applyMonToFri
          ? `Horario asignado de Lunes a Viernes para ${editingCell.tecnico.nombre_completo}.`
          : 'Horario asignado y notificado al técnico.'
      );
      setEditingCell(null);
      loadHorarios();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo guardar el horario.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCell = async () => {
    if (!editingCell?.existing?.id) return;
    setSaving(true);
    try {
      await deleteHorarioTecnicoRequest(editingCell.existing.id);
      setEditingCell(null);
      loadHorarios();
    } catch (err) {
      showErrorAlert(extractApiError(err, 'No se pudo eliminar el horario.'));
    } finally {
      setSaving(false);
    }
  };

  const onlyTecnicos = useMemo(
    () => tecnicos.filter((t) => t.rol === 'TECNICO' || t.rol === 'ADMIN'),
    [tecnicos]
  );

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 shadow-xs overflow-hidden">
      <div className="p-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-zinc-50/70">
        <div>
          <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#D91E1E]" />
            Horarios de Trabajo del Personal
          </h3>
          <p className="text-xs text-zinc-500">
            Haz clic en cualquier día para asignar turno, horario de entrada/salida o descanso.
          </p>
        </div>
        {loading && (
          <span className="text-xs text-zinc-500 inline-flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D91E1E]" />
            Cargando...
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-zinc-900 text-white text-[11px] uppercase">
              <th className="py-3 px-3 font-bold min-w-[190px]">Técnico</th>
              {days.map((dayIso) => {
                const { dayName, dayLabel } = formatShortDay(dayIso);
                return (
                  <th key={dayIso} className="py-3 px-2.5 font-bold text-center min-w-[115px]">
                    {dayName} <span className="text-zinc-300 font-normal">{dayLabel}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {onlyTecnicos.length === 0 ? (
              <tr>
                <td colSpan={days.length + 1} className="py-10 text-center text-zinc-500">
                  No hay técnicos activos registrados.
                </td>
              </tr>
            ) : (
              onlyTecnicos.map((tec) => (
                <tr key={tec.id} className="hover:bg-zinc-50/70">
                  <td className="py-2.5 px-3 font-bold text-zinc-900">
                    <div>
                      {tec.codigo_tecnico ? `${tec.codigo_tecnico} · ` : ''}
                      {tec.nombre_completo}
                    </div>
                    {tec.especialidad && (
                      <div className="text-[10px] font-normal text-zinc-500">{tec.especialidad}</div>
                    )}
                  </td>
                  {days.map((dayIso) => {
                    const h = horarioMap[`${tec.id}_${dayIso}`];
                    return (
                      <td key={dayIso} className="py-2 px-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => openCellEditor(tec, dayIso)}
                          className={`w-full min-h-12 px-2 py-1.5 rounded-xl border text-[11px] transition-all ${
                            !h
                              ? 'border-dashed border-zinc-200 text-zinc-400 hover:border-[#D91E1E] hover:text-[#D91E1E]'
                              : h.es_descanso
                                ? 'bg-zinc-100 border-zinc-300 text-zinc-600 font-bold'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:border-emerald-400'
                          }`}
                        >
                          {!h ? (
                            '+ Asignar'
                          ) : h.es_descanso ? (
                            <span>Descanso</span>
                          ) : (
                            <div className="space-y-0.5">
                              <p className="font-extrabold">
                                {fmtTime(h.hora_inicio)} - {fmtTime(h.hora_fin)}
                              </p>
                              {h.turno_nombre && (
                                <p className="text-[10px] text-emerald-700 font-semibold truncate">
                                  {h.turno_nombre}
                                </p>
                              )}
                            </div>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editingCell && (
        <Modal
          isOpen
          onClose={() => setEditingCell(null)}
          title="Asignar Horario de Trabajo"
          subtitle={`${editingCell.tecnico.nombre_completo} • ${editingCell.fecha}`}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Plantillas rápidas de turno</label>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      turnoNombre === p.turno && esDescanso === p.descanso
                        ? 'bg-zinc-900 text-[#F8B028] border-zinc-900'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="chk-descanso"
                type="checkbox"
                checked={esDescanso}
                onChange={(e) => {
                  setEsDescanso(e.target.checked);
                  if (e.target.checked) setTurnoNombre('Descanso');
                }}
                className="w-4 h-4 accent-[#D91E1E]"
              />
              <label htmlFor="chk-descanso" className="text-xs font-bold text-zinc-800">
                Día libre / Descanso
              </label>
            </div>

            {!esDescanso && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Hora entrada *</label>
                  <input
                    type="time"
                    value={horaInicio}
                    onChange={(e) => setHoraInicio(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Hora salida *</label>
                  <input
                    type="time"
                    value={horaFin}
                    onChange={(e) => setHoraFin(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nombre del turno</label>
                  <input
                    type="text"
                    value={turnoNombre}
                    onChange={(e) => setTurnoNombre(e.target.value)}
                    placeholder="Ej. Mañana"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div>
              <label className={labelClass}>Observación (opcional)</label>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Ej. Guardia de caldera o apoyo línea 2..."
                className={inputClass}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-200">
              {editingCell.existing ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDeleteCell}
                  className="min-h-10 px-3 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Quitar
                </button>
              ) : (
                <span />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveCell(true)}
                  className="min-h-10 px-3.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-800 inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5 text-[#D91E1E]" />
                  Aplicar Lun–Vie
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveCell(false)}
                  className="min-h-10 px-4 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Guardar día
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
