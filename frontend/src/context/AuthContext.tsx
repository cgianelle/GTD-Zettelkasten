import { createContext, useContext, useState, useCallback, useEffect, useMemo, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { TOKEN_KEY, setUnauthorizedHandler } from "../api/client";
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

interface JwtPayload {
  sub: string;
  username: string;
  is_admin: boolean;
  must_change_password: boolean;
  exp: number;
}

/** Decodes the (unverified) payload of a JWT; the server remains the authority on every request. */
export function parseJwtPayload(token: string): JwtPayload | null {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

function decodeToken(token: string): AuthUser | null {
  const payload = parseJwtPayload(token);
  if (!payload) return null;
  return {
    id: parseInt(payload.sub, 10),
    username: payload.username,
    is_admin: payload.is_admin,
    must_change_password: payload.must_change_password,
  };
}

function isTokenExpired(token: string): boolean {
  const payload = parseJwtPayload(token);
  return !payload || payload.exp * 1000 < Date.now();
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [stored] = useState(loadStoredAuth);
  const [token, setToken] = useState<string | null>(stored.token);
  const [user, setUser] = useState<AuthUser | null>(stored.user);

  const endSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    queryClient.clear(); // never leave one user's cached data around for the next login
    navigate("/login", { replace: true });
  }, [navigate, queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(endSession);
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  const login = useCallback(async (username: string, password: string) => {
    const { data } = await authApi.login(username, password);
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setToken(data.access_token);
    setUser(decodeToken(data.access_token));
    return { must_change_password: data.must_change_password };
  }, []);

  const logout = endSession;

  const changePassword = useCallback(async (current: string, newPass: string) => {
    const { data } = await authApi.changePassword(current, newPass);
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setToken(data.access_token);
    setUser(decodeToken(data.access_token));
  }, []);

  const value = useMemo(
    () => ({ user, token, login, logout, changePassword }),
    [user, token, login, logout, changePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
