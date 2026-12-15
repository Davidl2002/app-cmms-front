import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Wifi, WifiOff, X } from 'lucide-react';
import logoAndes from '../../images/images.png';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import RoleBadge from '../ui/RoleBadge';
import { SIDEBAR_NAV_ITEMS } from './navConfig';

export default function Topbar({ sidebarOpen = true, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { isConnected, unreadCount } = useWebSocket();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentNav = SIDEBAR_NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));
  const pageTitle = currentNav?.label || 'CMMS ANDESFOODS';

  const visibleItems = SIDEBAR_NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.rol)
  );

  return (
    <>
      <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-zinc-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Botón menú completo en móvil */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="md:hidden p-2 -ml-1.5 rounded-xl text-zinc-600 hover:bg-zinc-100 active:bg-zinc-200"
            aria-label="Abrir menú de navegación"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Botón ocultar/mostrar Sidebar en escritorio */}
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="hidden md:inline-flex p-2 -ml-1.5 rounded-xl text-zinc-600 hover:text-[#D91E1E] hover:bg-red-50 transition-colors"
              title={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
              aria-label={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-5 h-5" />
              ) : (
                <PanelLeftOpen className="w-5 h-5" />
              )}
            </button>
          )}

          {/* Logo compacto en móvil */}
          <img
            src={logoAndes}
            alt="ANDESFOODS"
            className="h-5 w-auto object-contain md:hidden shrink-0"
          />

          <div className="min-w-0 hidden sm:block md:block">
            <h1 className="text-base sm:text-lg font-extrabold text-zinc-900 truncate">
              {pageTitle}
            </h1>
            <p className="hidden sm:block text-xs text-zinc-500 truncate">
              Planta ANDESFOODS • Gestión de Mantenimiento e Inocuidad
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* Estado de canal WebSocket */}
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
            }`}
            title={isConnected ? 'Notificaciones en vivo activas' : 'Reconectando canal en vivo'}
          >
            {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isConnected ? 'En línea' : 'Offline'}</span>
          </span>

          {/* Acceso directo a Notificaciones */}
          <Link
            to="/notificaciones"
            className="relative p-2 rounded-xl text-zinc-600 hover:text-[#D91E1E] hover:bg-red-50 transition-colors"
            title="Centro de notificaciones"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-[#D91E1E] text-white text-[10px] font-extrabold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <div className="hidden sm:flex items-center gap-2 pl-2.5 border-l border-zinc-200">
            <RoleBadge rol={user?.rol} />
            {user?.codigo_tecnico && (
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[#F8B028] text-xs font-mono font-extrabold">
                {user.codigo_tecnico}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Drawer móvil */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[84vw] bg-white text-zinc-900 flex flex-col h-full shadow-2xl z-10">
            <div className="p-4 flex items-center justify-between border-b border-zinc-200">
              <div>
                <img src={logoAndes} alt="ANDESFOODS" className="h-7 w-auto object-contain" />
                <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mt-1">
                  Menú Operativo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 py-3.5 bg-zinc-50 border-b border-zinc-200">
              <p className="text-sm font-bold text-zinc-900 truncate">{user?.nombre_completo}</p>
              <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
              <div className="mt-2 flex items-center gap-2">
                <RoleBadge rol={user?.rol} />
                {user?.codigo_tecnico && (
                  <span className="px-2 py-0.5 rounded bg-zinc-900 text-[#F8B028] text-xs font-mono font-bold">
                    {user.codigo_tecnico}
                  </span>
                )}
              </div>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold ${
                        isActive
                          ? 'bg-[#D91E1E] text-white shadow-sm'
                          : 'text-zinc-700 hover:bg-red-50 hover:text-[#D91E1E]'
                      }`
                    }
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="p-4 border-t border-zinc-200 bg-zinc-50">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  logout();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-50 text-[#D91E1E] border border-red-200 text-sm font-bold"
              >
                <LogOut className="w-4 h-4" />
                Cerrar Sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
