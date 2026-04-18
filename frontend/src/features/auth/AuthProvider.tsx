"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApiError } from "@/lib/http";
import { getMe, login, register } from "./auth-api";
import { AuthState, SessionUser } from "./types";
import { clearToken, readToken, writeToken } from "./token";

type AuthContextValue = {
  auth: AuthState;
  token: string | null;
  refreshSession: () => Promise<SessionUser | null>;
  loginVoter: (email: string, password: string) => Promise<SessionUser>;
  loginAdmin: (email: string, password: string) => Promise<SessionUser>;
  registerVoter: (email: string, nationalId: string, password: string) => Promise<SessionUser>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isUnauthorized(error: unknown): boolean {
  return Boolean((error as ApiError)?.code === 401);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });
  const [token, setToken] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    const currentToken = readToken();
    if (!currentToken) {
      setToken(null);
      setAuth({ status: "anonymous" });
      return null;
    }

    try {
      const user = await getMe(currentToken);
      setToken(currentToken);
      setAuth({ status: "authenticated", user });
      return user;
    } catch (error) {
      clearToken();
      setToken(null);
      setAuth({ status: "anonymous" });
      if (!isUnauthorized(error)) {
        throw error;
      }
      return null;
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => window.clearTimeout(id);
  }, [refreshSession]);

  const loginByRole = useCallback(
    async (email: string, password: string, expectedAdmin: boolean) => {
      const { token: nextToken } = await login({ email, password });
      writeToken(nextToken);
      setToken(nextToken);

      const user = await getMe(nextToken);
      setAuth({ status: "authenticated", user });

      if (user.isAdmin !== expectedAdmin) {
        clearToken();
        setToken(null);
        setAuth({ status: "anonymous" });
        throw new Error(expectedAdmin ? "This account is not an admin account." : "Admin accounts must use the admin portal.");
      }

      return user;
    },
    []
  );

  const loginVoter = useCallback(
    async (email: string, password: string) => loginByRole(email, password, false),
    [loginByRole]
  );

  const loginAdmin = useCallback(
    async (email: string, password: string) => loginByRole(email, password, true),
    [loginByRole]
  );

  const registerVoter = useCallback(async (email: string, nationalId: string, password: string) => {
    const { token: nextToken } = await register({ email, national_id: nationalId, password });
    writeToken(nextToken);
    setToken(nextToken);
    const user = await getMe(nextToken);
    if (user.isAdmin) {
      clearToken();
      setToken(null);
      setAuth({ status: "anonymous" });
      throw new Error("Admin account registration is not supported in voter portal.");
    }
    setAuth({ status: "authenticated", user });
    return user;
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setToken(null);
    setAuth({ status: "anonymous" });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      auth,
      token,
      refreshSession,
      loginVoter,
      loginAdmin,
      registerVoter,
      logout,
    }),
    [auth, loginAdmin, loginVoter, logout, refreshSession, registerVoter, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
