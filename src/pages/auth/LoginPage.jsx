import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { extractApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import logoAndes from '../../images/images.png';
import { getDefaultRouteForRole } from '../../utils/roles';

export default function LoginPage() {
  const { isAuthenticated, user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAuthenticated && user) {
    return <Navigate to={getDefaultRouteForRole(user.rol)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email.trim() || !password) {
      setErrorMsg('Ingresa tu correo institucional y contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedUser = await login(email.trim(), password);
      navigate(getDefaultRouteForRole(loggedUser.rol), { replace: true });
    } catch (err) {
      setErrorMsg(extractApiError(err, 'No fue posible iniciar sesión.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-[#2a0a0a] to-zinc-900 flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        {/* Tarjeta de acceso con franja superior corporativa y logo oficial sobre blanco */}
        <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden">
          <div className="h-2 w-full bg-gradient-to-r from-[#D91E1E] via-[#e82020] to-[#F8B028]" />

          <div className="p-6 sm:p-8">
            <div className="flex flex-col items-center text-center pb-6 mb-6 border-b border-zinc-100">
              <img
                src={logoAndes}
                alt="ANDESFOODS"
                className="h-10 sm:h-11 w-auto object-contain select-none mb-3"
              />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-[#D91E1E] border border-red-100 text-[11px] font-extrabold uppercase tracking-wider">
                Sistema CMMS • Mantenimiento
              </span>
            </div>

            <div className="mb-5">
              <h2 className="text-lg font-extrabold text-zinc-900">Iniciar Sesión</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Accede con tus credenciales de mantenimiento o verificación de inocuidad.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-2.5 text-xs sm:text-sm"
              >
                <AlertCircle className="w-5 h-5 text-[#D91E1E] shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-bold text-zinc-700 uppercase tracking-wide mb-1.5"
                >
                  Correo Electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4.5 h-4.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@andesfoods.ec"
                    className="w-full min-h-12 pl-10 pr-4 rounded-xl border border-zinc-300 bg-zinc-50 focus:bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#D91E1E] focus:border-[#D91E1E] transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-zinc-700 uppercase tracking-wide mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4.5 h-4.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full min-h-12 pl-10 pr-11 rounded-xl border border-zinc-300 bg-zinc-50 focus:bg-white text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#D91E1E] focus:border-[#D91E1E] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4.5 h-4.5" />
                    ) : (
                      <Eye className="w-4.5 h-4.5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-12 mt-2 rounded-xl bg-[#D91E1E] hover:bg-[#b91818] active:bg-[#991b1b] disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-red-600/20 flex items-center justify-center gap-2 transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                    Validando acceso...
                  </>
                ) : (
                  'Ingresar al Sistema'
                )}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <ShieldCheck className="w-4 h-4 text-[#D91E1E] shrink-0" />
              <span>Control de acceso RBAC y trazabilidad de inocuidad</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
