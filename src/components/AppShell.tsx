import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  LogOut,
  Menu,
  Plus,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { Button } from './ui/button';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Panel de Tickets',
  '/nuevo': 'Nuevo Reporte de Incidencia',
  '/admin/salas': 'Salas y Códigos QR',
  '/estadisticas': 'Estadísticas',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, authError, signInWithGoogle, signOutUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'Mesa de Servicios TI';

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto h-5 w-40 rounded bg-slate-100 animate-pulse mb-3" />
          <div className="mx-auto h-4 w-56 rounded bg-slate-100 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6">
        <header className="max-w-5xl w-full mx-auto flex items-center justify-between py-2">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            MesaTI Campus
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center py-12">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-700 mb-5">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 mb-2">
              Mesa de Servicios TI
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Inicia sesión con tu cuenta institucional de Google para consultar salas,
              registrar incidencias en aulas y gestionar tickets de soporte técnico.
            </p>

            {authError && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {authError}
              </div>
            )}

            <Button
              type="button"
              onClick={signInWithGoogle}
              className="w-full h-11"
            >
              Continuar con Google
            </Button>
          </div>
        </main>

        <footer className="max-w-5xl w-full mx-auto text-xs text-slate-500 py-2">
          Dirección de Tecnologías de la Información · Soporte Académico
        </footer>
      </div>
    );
  }

  const navItems = [
    { to: '/', label: 'Dashboard', icon: ClipboardList },
    { to: '/nuevo', label: 'Nuevo Reporte', icon: Plus },
    { to: '/admin/salas', label: 'Salas / QR', icon: QrCode },
    { to: '/estadisticas', label: 'Estadísticas', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-slate-100 border-r border-slate-800">
        <div className="h-16 px-6 flex items-center border-b border-slate-800/80">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            MesaTI Campus
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navegación principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <div className="mb-3 px-2">
            <p className="text-sm font-medium text-white truncate">
              {user.displayName || 'Personal Universitario'}
            </p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-slate-300 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-slate-950 text-slate-100 h-full">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
                MesaTI Campus
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                        isActive
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              <p className="text-sm font-medium text-white truncate px-2">
                {user.displayName || 'Personal Universitario'}
              </p>
              <p className="text-xs text-slate-400 truncate px-2 mb-3">
                {user.email}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  signOutUser();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-slate-300 hover:bg-slate-900 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                Mesa de Servicios TI
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {pageTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {location.pathname === '/nuevo' ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/">Volver al Dashboard</Link>
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link to="/nuevo">
                  <Plus className="h-4 w-4" />
                  <span>Reportar problema</span>
                </Link>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
