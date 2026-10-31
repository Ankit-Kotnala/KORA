"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

import { getCurrentUser, type AuthUser } from "@/lib/api";

type AuthContextValue = {
  user: AuthUser | null;
  authLoading: boolean;
  setUser: (user: AuthUser | null) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider.");
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const loadUser = useCallback(async () => {
    try {
      setUser(await getCurrentUser());
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  return <AuthContext.Provider value={{ user, authLoading, setUser }}>{children}</AuthContext.Provider>;
}
