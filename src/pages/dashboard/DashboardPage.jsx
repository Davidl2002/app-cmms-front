import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Cpu,
  Database,
  FileSpreadsheet,
  HardDrive,
  Users,
  Wifi,
} from 'lucide-react';
import { getHealthRequest } from '../../api/auth.api';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { ROLE_LABELS, ROLES } from '../../utils/roles';

export default function DashboardPage() {
  const { user } = useAuth();
  const { isConnected } = useWebSocket();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    getHealthRequest()
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth({ status: 'offline' });
      });
    return () => {
      active = false;
    };
  }, []);

  const quickCards = [
    {
      to: '/planificacion',
      title: 'Planificación Semanal',
      code: 'RM-PSM-01',
      desc: 'Organizar cronograma semanal y asignar técnicos responsables.',
      icon: CalendarDays,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
    {
      to: '/ordenes-trabajo',
      title: 'Órdenes de Trabajo',
      code: 'RM-OTC-01',
      desc: 'Seguimiento de ejecución, evidencias fotográficas y firmas de cierre.',
      icon: ClipboardList,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR, ROLES.TECNICO],
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      to: '/bitacora',
      title: 'Bitácora de Mantenimiento',
      code: 'RM-BTM-01',
      desc: 'Hallazgos diarios, trabajos no planificados y escalamiento a OT.',
      icon: BookOpen,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
    {
      to: '/activos',
      title: 'Catálogo de Activos y Plan Maestro',
      code: 'MAESTROS',
      desc: 'Equipos, ubicaciones, activos agrupados y frecuencias preventivas.',
      icon: Cpu,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR, ROLES.TECNICO],
      accent: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    },
    {
      to: '/reportes',
      title: 'Reportes y Auditoría',
      code: 'PDF / EXCEL',
      desc: 'Descarga oficial de formatos con imágenes y firmas incrustadas.',
      icon: FileSpreadsheet,
      roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR],
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      to: '/usuarios',
      title: 'Gestión de Usuarios',
      code: 'RBAC',
      desc: 'Administración de personal, códigos de técnico y control de acceso.',
      icon: Users,
      roles: [ROLES.SUPERADMIN],
      accent: 'bg-red-50 text-[#D91E1E] border-red-200',
    },
  ].filter((card) => user && card.roles.includes(user.rol));

  const pgOk = health?.components?.postgresql === 'ok';
  const minioOk = health?.components?.minio === 'ok';

  return (
    <div className="space-y-6">
      {/* Banner corporativo ANDESFOODS (Rojo + Acento Dorado) */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#B91C1C] via-[#D91E1E] to-[#991B1B] rounded-2xl p-5 sm:p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F8B028]" />
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#F8B028]">
              Centro de Control CMMS
            </p>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold">
            Hola, {user?.nombre_completo}
          </h2>
          <p className="text-xs sm:text-sm text-red-100">
            Plataforma centralizada de mantenimiento e inocuidad de ANDESFOODS.
          </p>
        </div>
        <div className="self-start sm:self-center">
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white text-[#B91C1C] shadow-xs">
            {ROLE_LABELS[user?.rol] || user?.rol}
          </span>
        </div>
      </div>

      {/* Estado en vivo de infraestructura */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              pgOk ? 'bg-emerald-50 text-emerald-600' : 'bg-zinc-100 text-zinc-500'
            }`}
          >
            <Database className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-zinc-500 font-medium truncate">Base de Datos PostgreSQL</p>
            <p className="text-sm font-extrabold text-zinc-900 truncate">
              {health ? (pgOk ? 'Conectada (OK)' : 'Verificando / Offline') : 'Consultando...'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              minioOk ? 'bg-amber-50 text-amber-600' : 'bg-zinc-100 text-zinc-500'
            }`}
          >
            <HardDrive className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-zinc-500 font-medium truncate">Almacenamiento MinIO (S3)</p>
            <p className="text-sm font-extrabold text-zinc-900 truncate">
              {health
                ? minioOk
                  ? `Bucket: ${health.components?.s3_bucket}`
                  : 'Offline'
                : 'Consultando...'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              isConnected ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            <Wifi className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-zinc-500 font-medium truncate">Canal Tiempo Real (WS)</p>
            <p className="text-sm font-extrabold text-zinc-900 truncate">
              {isConnected ? 'Activo y escuchando' : 'Reconectando...'}
            </p>
          </div>
        </div>
      </div>

      {/* Accesos rápidos por módulo */}
      <div>
        <div className="flex items-center gap-2 mb-3.5">
          <Activity className="w-4 h-4 text-[#D91E1E]" />
          <h3 className="text-xs sm:text-sm font-extrabold text-zinc-800 uppercase tracking-wide">
            Módulos Disponibles para tu Rol
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group bg-white rounded-2xl border border-zinc-200 hover:border-[#D91E1E] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${card.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-[11px] font-mono font-bold">
                      {card.code}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-zinc-900 group-hover:text-[#D91E1E] transition-colors">
                      {card.title}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{card.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#D91E1E]">
                  <span>Abrir módulo</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
