"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi, getAuthToken, setAuthToken, settingsApi } from "@/services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = useCallback((theme) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.add("light");
      root.classList.remove("dark");
    } else {
      root.classList.add("dark");
      root.classList.remove("light");
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setSettings(null);
      setLoading(false);
      return null;
    }
    try {
      const [me, userSettings] = await Promise.all([authApi.me(), settingsApi.get()]);
      setUser(me);
      setSettings(userSettings);
      applyTheme(userSettings?.theme || "dark");
      return me;
    } catch {
      setAuthToken(null);
      setUser(null);
      setSettings(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithToken = useCallback(
    async (token, userObj) => {
      setAuthToken(token);
      setUser(userObj);
      try {
        const userSettings = await settingsApi.get();
        setSettings(userSettings);
        applyTheme(userSettings?.theme || "dark");
      } catch {}
    },
    [applyTheme]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {}
    setAuthToken(null);
    setUser(null);
    setSettings(null);
    router.push("/login");
  }, [router]);

  const updateLocalTheme = useCallback(
    (theme) => {
      applyTheme(theme);
      setSettings((prev) => (prev ? { ...prev, theme } : prev));
    },
    [applyTheme]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        setSettings,
        loading,
        refreshUser,
        loginWithToken,
        logout,
        updateLocalTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
