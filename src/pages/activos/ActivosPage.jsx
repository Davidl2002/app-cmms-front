import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, ListChecks } from 'lucide-react';
import { getCategoriasRequest, getUbicacionesRequest } from '../../api/activos.api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import ActivosTab from './ActivosTab';
import PlanMaestroTab from './PlanMaestroTab';

const TABS = [
  { id: 'activos', label: 'Catálogo de Activos', icon: Cpu },
  { id: 'plan', label: 'Plan Maestro', icon: ListChecks },
];

export default function ActivosPage() {
  const { user } = useAuth();
  const canEdit = user && [ROLES.SUPERADMIN, ROLES.ADMIN].includes(user.rol);

  const [tab, setTab] = useState('activos');
  const [ubicaciones, setUbicaciones] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [activoFilter, setActivoFilter] = useState(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    getUbicacionesRequest().then((r) => setUbicaciones(r.items)).catch(() => {});
    getCategoriasRequest().then((r) => setCategorias(r.items)).catch(() => {});
  }, []);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const handleViewPlan = (activo) => {
    setActivoFilter(activo);
    setTab('plan');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-zinc-900">Activos y Plan Maestro</h2>
        <p className="text-xs sm:text-sm text-zinc-500">
          Catálogo de equipos, activos agrupados y tareas preventivas.{' '}
          {!canEdit && 'Modo consulta.'}
        </p>
      </div>

      {/* Pestañas */}
      <div className="flex gap-1.5 p-1 bg-zinc-200/60 rounded-xl w-full sm:w-fit">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 sm:flex-none min-h-10 px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 transition-all ${
                active ? 'bg-white text-[#D91E1E] shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2.5 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {tab === 'activos' ? (
        <ActivosTab
          canEdit={canEdit}
          ubicaciones={ubicaciones}
          categorias={categorias}
          onViewPlan={handleViewPlan}
          onFeedback={showFeedback}
        />
      ) : (
        <PlanMaestroTab
          canEdit={canEdit}
          activoFilter={activoFilter}
          onClearActivoFilter={() => setActivoFilter(null)}
          onFeedback={showFeedback}
        />
      )}
    </div>
  );
}
