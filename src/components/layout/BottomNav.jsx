import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { getMobileBottomItems } from './navConfig';

export default function BottomNav() {
  const { user } = useAuth();
  const { unreadCount } = useWebSocket();

  if (!user) return null;
  const items = getMobileBottomItems(user.rol);

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 shadow-[0_-4px_16px_rgba(24,24,27,0.06)] pb-safe"
    >
      <div className="grid grid-cols-4 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          const showBadge = item.isNotification && unreadCount > 0;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors ${
                  isActive ? 'text-[#D91E1E]' : 'text-zinc-500 hover:text-zinc-800'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 inset-x-5 h-0.5 rounded-b-full bg-gradient-to-r from-[#D91E1E] to-[#F8B028]" />
                  )}
                  <div className="relative">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#D91E1E] stroke-[2.4]' : ''}`} />
                    {showBadge && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#D91E1E] text-white text-[10px] font-extrabold flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </div>
                  <span className="truncate max-w-[76px]">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
