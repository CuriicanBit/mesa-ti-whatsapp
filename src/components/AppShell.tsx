import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  LogOut,
  Menu,
  Plus,
  QrCode,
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

const ROL_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  TECNICO: 'Técnico',
  CENTRAL: 'Central',
  PROFESOR: 'Profesor',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, signOutUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'Mesa de Servicios TI';

  // Public shell for /nuevo when no staff user is signed in
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link
            to="/nuevo"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MesaTI Campus
          </Link>

          <Button asChild variant="outline" size="sm">
            <Link to="/login">Acceso técnicos</Link>
          </Button>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full mx-auto">
          {children}
        </main>
      </div>
    );
  }

  const canViewStats = user.rol === 'ADMIN' || user.rol === 'CENTRAL';
  const navItems = [
    { to: '/', label: 'Dashboard', icon: ClipboardList },
    { to: '/nuevo', label: 'Nuevo Reporte', icon: Plus },
    { to: '/admin/salas', label: 'Salas / QR', icon: QrCode },
    ...(canViewStats
      ? [{ to: '/estadisticas', label: 'Estadísticas', icon: BarChart3 }]
      : []),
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
              {user.nombre}
            </p>
            <p className="text-xs text-slate-400 truncate">
              {user.email} · {ROL_LABELS[user.rol] ?? user.rol}
            </p>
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
                {user.nombre}
              </p>
              <p className="text-xs text-slate-400 truncate px-2 mb-3">
                {user.email} · {ROL_LABELS[user.rol] ?? user.rol}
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
