import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import ModulePlaceholder from './components/ui/ModulePlaceholder';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WebSocketProvider } from './context/WebSocketContext';
import LoginPage from './pages/auth/LoginPage';
import UsuariosPage from './pages/auth/UsuariosPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import NotificacionesPage from './pages/notificaciones/NotificacionesPage';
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
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Rutas autenticadas bajo el Layout Responsive (Sidebar + Topbar + BottomNav) */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route index element={<HomeRedirect />} />

                {/* Resumen Operativo */}
                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR]}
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
                  path="/activos"
                  element={
                    <ModulePlaceholder
                      title="Catálogo de Activos y Plan Maestro"
                      formatCode="CATÁLOGOS"
                      phaseLabel="Fase 2 Frontend"
                      description="Consulta filtrada de ubicaciones, equipos, activos agrupados (Coches de Secado) y tareas del Plan Maestro."
                    />
                  }
                />

                <Route
                  element={<ProtectedRoute allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]} />}
                >
                  <Route
                    path="/planificacion"
                    element={
                      <ModulePlaceholder
                        title="Planificación Semanal de Mantenimiento"
                        formatCode="RM-PSM-01"
                        phaseLabel="Fase 3 Frontend"
                        description="Tablero semanal por días para programación preventiva y asignación múltiple de técnicos responsables."
                      />
                    }
                  />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.TECNICO, ROLES.ADMIN, ROLES.SUPERADMIN]}
                    />
                  }
                >
                  <Route
                    path="/mis-tareas"
                    element={
                      <ModulePlaceholder
                        title="Mis Tareas Asignadas"
                        formatCode="RM-PSM-01"
                        phaseLabel="Fase 3 Frontend"
                        description="Agenda móvil priorizada por día para técnicos en planta con acceso directo para iniciar Órdenes de Trabajo."
                      />
                    }
                  />
                </Route>

                <Route
                  path="/ordenes-trabajo"
                  element={
                    <ModulePlaceholder
                      title="Órdenes de Trabajo y Evidencias"
                      formatCode="RM-OTC-01"
                      phaseLabel="Fase 4 Frontend"
                      description="Ejecución de checklist en campo, captura y compresión de fotografías hacia MinIO y flujo de 3 firmas digitales."
                    />
                  }
                />

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.TECNICO, ROLES.ADMIN, ROLES.SUPERADMIN]}
                    />
                  }
                >
                  <Route
                    path="/bitacora"
                    element={
                      <ModulePlaceholder
                        title="Bitácora de Mantenimiento"
                        formatCode="RM-BTM-01"
                        phaseLabel="Fase 5 Frontend"
                        description="Registro rápido de hallazgos y mantenimientos no planificados con fotografías directas y escalamiento a OT."
                      />
                    }
                  />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR]}
                    />
                  }
                >
                  <Route
                    path="/reportes"
                    element={
                      <ModulePlaceholder
                        title="Centro de Reportes Oficiales"
                        formatCode="PDF / EXCEL"
                        phaseLabel="Fase 6 Frontend"
                        description="Descarga centralizada de RM-PSM-01, RM-OTC-01 y RM-BTM-01 auditables para control de calidad e inocuidad."
                      />
                    }
                  />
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
