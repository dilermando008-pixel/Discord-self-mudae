import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation } from "wouter";

interface AuthContextType {
  isAuthenticated: boolean;
  token: string | null;
  username: string | null;
  isAdmin: boolean;
  isViewer: boolean;
  viewerGuildId: string;
  login: (token: string, username: string, isAdmin: boolean, isViewer?: boolean, viewerGuildId?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isViewer, setIsViewer] = useState(false);
  const [viewerGuildId, setViewerGuildId] = useState("");
  const [, setLocation] = useLocation();

  useEffect(() => {
    const stored = localStorage.getItem("mudae_token");
    const storedUser = localStorage.getItem("mudae_username");
    const storedAdmin = localStorage.getItem("mudae_isAdmin");
    const storedViewer = localStorage.getItem("mudae_isViewer");
    const storedGuildId = localStorage.getItem("mudae_viewerGuildId");
    if (stored && storedUser) {
      setToken(stored);
      setUsername(storedUser);
      setIsAdmin(storedAdmin === "true");
      setIsViewer(storedViewer === "true");
      setViewerGuildId(storedGuildId ?? "");
      setIsAuthenticated(true);
    }
  }, []);

  const login = (t: string, u: string, admin: boolean, viewer = false, guildId = "") => {
    localStorage.setItem("mudae_token", t);
    localStorage.setItem("mudae_username", u);
    localStorage.setItem("mudae_isAdmin", String(admin));
    localStorage.setItem("mudae_isViewer", String(viewer));
    localStorage.setItem("mudae_viewerGuildId", guildId);
    setToken(t);
    setUsername(u);
    setIsAdmin(admin);
    setIsViewer(viewer);
    setViewerGuildId(guildId);
    setIsAuthenticated(true);
  };

  const logout = () => {
    localStorage.removeItem("mudae_token");
    localStorage.removeItem("mudae_username");
    localStorage.removeItem("mudae_isAdmin");
    localStorage.removeItem("mudae_isViewer");
    localStorage.removeItem("mudae_viewerGuildId");
    setToken(null);
    setUsername(null);
    setIsAdmin(false);
    setIsViewer(false);
    setViewerGuildId("");
    setIsAuthenticated(false);
    setLocation("/login");
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, token, username, isAdmin, isViewer, viewerGuildId, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
