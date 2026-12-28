import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import GlobalAlertModal from './components/ui/GlobalAlertModal';
import ModulePlaceholder from './components/ui/ModulePlaceholder';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WebSocketProvider } from './context/WebSocketContext';
import ActivosPage from './pages/activos/ActivosPage';
import LoginPage from './pages/auth/LoginPage';
import UsuariosPage from './pages/auth/UsuariosPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import BitacoraPage from './pages/bitacora/BitacoraPage';
import NotificacionesPage from './pages/notificaciones/NotificacionesPage';
import OrdenesTrabajoPage from './pages/ordenes_trabajo/OrdenesTrabajoPage';
import ReportesPage from './pages/reportes/ReportesPage';
import MisTareasPage from './pages/planificacion/MisTareasPage';
import PlanificacionPage from './pages/planificacion/PlanificacionPage';
import { getDefaultRouteForRole, ROLES } from './utils/roles';

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDefaultRouteForRole(user.rol)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WebSocketProvider>
          <GlobalAlertModal />
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Rutas autenticadas bajo el Layout Responsive (Sidebar + Topbar + BottomNav) */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route index element={<HomeRedirect />} />

                {/* Dashboard KPIs */}
                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[
                        ROLES.SUPERADMIN,
                        ROLES.ADMIN,
                        ROLES.VERIFICADOR,
                        ROLES.TECNICO,
                      ]}
                    />
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                </Route>

                {/* Gestión de Usuarios (Exclusivo SUPERADMIN - Fase 1) */}
                <Route element={<ProtectedRoute allowedRoles={[ROLES.SUPERADMIN]} />}>
                  <Route path="/usuarios" element={<UsuariosPage />} />
                </Route>

                {/* Centro de Notificaciones en Tiempo Real */}
                <Route path="/notificaciones" element={<NotificacionesPage />} />

                {/* Vistas preparadas para Fases 2 a 6 */}
                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO]}
                    />
                  }
                >
                  <Route path="/activos" element={<ActivosPage />} />
                </Route>

                <Route
                  element={<ProtectedRoute allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]} />}
                >
                  <Route path="/planificacion" element={<PlanificacionPage />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.TECNICO, ROLES.ADMIN, ROLES.SUPERADMIN]}
                    />
                  }
                >
                  <Route path="/mis-tareas" element={<MisTareasPage />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR]}
                    />
                  }
                >
                  <Route path="/ordenes-trabajo" element={<OrdenesTrabajoPage />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.TECNICO, ROLES.ADMIN, ROLES.SUPERADMIN]}
                    />
                  }
                >
                  <Route path="/bitacora" element={<BitacoraPage />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}
                    />
                  }
                >
                  <Route path="/reportes" element={<ReportesPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </WebSocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
