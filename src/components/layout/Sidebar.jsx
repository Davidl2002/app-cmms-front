import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import logoAndes from '../../images/images.png';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { ROLE_LABELS } from '../../utils/roles';
import { SIDEBAR_NAV_ITEMS } from './navConfig';

export default function Sidebar({ isOpen = true }) {
  const { user, logout } = useAuth();
  const { unreadCount, isConnected } = useWebSocket();

  if (!isOpen) return null;

  const visibleItems = SIDEBAR_NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.rol)
  );

  return (
    <aside className="hidden md:flex md:flex-col md:w-68 md:shrink-0 md:sticky md:top-0 md:h-screen bg-white text-zinc-800 border-r border-zinc-200 shadow-xs z-30">
      {/* Cabecera con logo oficial ANDESFOODS sobre fondo blanco puro */}
      <div className="px-5 pt-5 pb-4 border-b border-zinc-200">
        <div className="flex flex-col items-start gap-1.5">
          <img
            src={logoAndes}
            alt="ANDESFOODS"
            className="h-8 w-auto object-contain select-none"
          />
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-6 rounded-full bg-gradient-to-r from-[#D91E1E] to-[#F8B028]" />
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              CMMS Mantenimiento
            </p>
          </div>
        </div>
      </div>

      {/* Navegación por rol */}
      <nav className="flex-1 px-3.5 py-4 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const showBadge = item.to === '/notificaciones' && unreadCount > 0;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-[#D91E1E] text-white shadow-md shadow-red-600/20'
                    : 'text-zinc-600 hover:bg-red-50/70 hover:text-[#D91E1E]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4.5 h-4.5 shrink-0 transition-colors ${
                        isActive
                          ? 'text-white'
                          : 'text-zinc-400 group-hover:text-[#D91E1E]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {showBadge && (
                    <span
                      className={`px-2 py-0.5 text-[11px] font-extrabold rounded-full ${
                        isActive
                          ? 'bg-[#F8B028] text-zinc-950'
                          : 'bg-[#D91E1E] text-white'
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Pie de sesión */}
      <div className="p-4 border-t border-zinc-200 bg-zinc-50/80 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#D91E1E] to-[#991B1B] flex items-center justify-center font-extrabold text-xs text-white shadow-xs shrink-0">
            {user?.codigo_tecnico || user?.nombre_completo?.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-zinc-900 truncate">{user?.nombre_completo}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  isConnected ? 'bg-emerald-500' : 'bg-zinc-400'
                }`}
                title={isConnected ? 'Tiempo real conectado' : 'Tiempo real desconectado'}
              />
              <p className="text-[11px] text-zinc-500 font-medium truncate">
                {ROLE_LABELS[user?.rol] || user?.rol}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-red-50 text-zinc-700 hover:text-[#D91E1E] border border-zinc-200 hover:border-red-200 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Cerrar Sesión
        </button>
      </div>
    </aside>
  );
}
