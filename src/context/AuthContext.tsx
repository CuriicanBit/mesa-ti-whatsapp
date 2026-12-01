import {
  createContext,
  useCallback,
  useContext,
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
  signInWithCredentials: (email: string, password: string) => Promise<void>;
  signOutUser: () => void;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const signInWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(
          payload?.error || 'Credenciales inválidas. Verifica tu correo y contraseña.'
        );
      }

      setToken(payload.token);
      setUser(payload.user);
    },
    []
  );

  const signOutUser = useCallback(() => {
    setUser(null);
    setToken(null);
  }, []);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(input, {
        ...init,
        headers,
      });

      if (res.status === 401 && token) {
        setUser(null);
        setToken(null);
      }

      return res;
    },
    [token]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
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
