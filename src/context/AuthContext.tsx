import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export interface AuthUser {
  id: string;
  email: string;
  nombre: string;
  rol: 'ADMIN' | 'TECNICO' | 'CENTRAL' | 'PROFESOR';
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  signInWithCredentials: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function parseResponseJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {
      error: `El servidor respondió con un formato inesperado (HTTP ${res.status}).`,
    };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
        });
        if (res.ok) {
          const payload = await parseResponseJson(res);
          const usuario = payload.usuario as AuthUser | undefined;
          if (active && usuario?.email) {
            setUser(usuario);
          }
        }
      } catch {
        // Ignore network errors during initial session probe
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const signInWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });

      const payload = await parseResponseJson(res);
      if (!res.ok) {
        throw new Error(
          (typeof payload.error === 'string' && payload.error) ||
            'Credenciales inválidas. Verifica tu correo y contraseña.'
        );
      }

      if (typeof payload.token === 'string') {
        setToken(payload.token);
      }
      if (payload.usuario && typeof payload.usuario === 'object') {
        setUser(payload.usuario as AuthUser);
      }
    },
    []
  );

  const signOutUser = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch {
      // Clear local state even if request fails
    }
    setUser(null);
    setToken(null);
  }, []);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(input, {
        ...init,
        credentials: 'include',
        headers,
      });

      if (res.status === 401 && (token || user)) {
        setUser(null);
        setToken(null);
      }

      return res;
    },
    [token, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signInWithCredentials,
        signOutUser,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
