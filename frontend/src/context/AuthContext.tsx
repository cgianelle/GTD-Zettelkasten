import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { TOKEN_KEY } from "../api/client";
import { authApi } from "../api/auth";

export interface AuthUser {
  id: number;
  username: string;
  is_admin: boolean;
  must_change_password: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  login: (username: string, password: string) => Promise<{ must_change_password: boolean }>;
  logout: () => void;
  changePassword: (current: string, newPass: string) => Promise<void>;
}

function decodeToken(token: string): AuthUser | null {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return {
      id: parseInt(payload.sub, 10),
      username: payload.username,
      is_admin: payload.is_admin,
      must_change_password: payload.must_change_password,
    };
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

function loadStoredAuth(): { token: string | null; user: AuthUser | null } {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token || isTokenExpired(token)) {
    localStorage.removeItem(TOKEN_KEY);
    return { token: null, user: null };
  }
  return { token, user: decodeToken(token) };
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = loadStoredAuth();
  const [token, setToken] = useState<string | null>(stored.token);
  const [user, setUser] = useState<AuthUser | null>(stored.user);

  const login = useCallback(async (username: string, password: string) => {
    const { data } = await authApi.login(username, password);
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setToken(data.access_token);
    setUser(decodeToken(data.access_token));
    return { must_change_password: data.must_change_password };
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    window.location.href = "/login";
  }, []);

  const changePassword = useCallback(async (current: string, newPass: string) => {
    const { data } = await authApi.changePassword(current, newPass);
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setToken(data.access_token);
    setUser(decodeToken(data.access_token));
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, login, logout, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
