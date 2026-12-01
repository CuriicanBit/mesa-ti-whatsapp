import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

export function LoginPage() {
  const { user, signInWithCredentials } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    const state = location.state as { from?: { pathname?: string } } | null;
    const redirectTo = state?.from?.pathname || '/';
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await signInWithCredentials(email.trim(), password);
      const state = location.state as { from?: { pathname?: string } } | null;
      const redirectTo = state?.from?.pathname || '/';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión. Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between py-2">
        <Link
          to="/nuevo"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
        >
          MesaTI Campus
        </Link>
        <Link
          to="/nuevo"
          className="text-sm font-medium text-blue-700 hover:underline whitespace-nowrap"
        >
          Reportar problema en sala
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center py-12">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-700 mb-5">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 mb-1.5">
            Acceso Mesa de Servicios TI
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Ingresa con tu correo institucional y contraseña.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="login-email">Correo electrónico</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@autonoma.cl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="login-password">Contraseña</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-11 mt-2"
            >
              {submitting ? 'Ingresando...' : 'Iniciar sesión'}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center">
            <Link
              to="/nuevo"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
            >
              ¿Eres profesor y necesitas reportar una falla? Ir a /nuevo
            </Link>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-500 py-2">
        Dirección de Tecnologías de la Información · Soporte Académico
      </footer>
    </div>
  );
}
