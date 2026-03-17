import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation } from "wouter";

interface AuthContextType {
  isAuthenticated: boolean;
  token: string | null;
  username: string | null;
  isAdmin: boolean;
  login: (token: string, username: string, isAdmin: boolean) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const stored = localStorage.getItem("mudae_token");
    const storedUser = localStorage.getItem("mudae_username");
    const storedAdmin = localStorage.getItem("mudae_isAdmin");
    if (stored && storedUser) {
      setToken(stored);
      setUsername(storedUser);
      setIsAdmin(storedAdmin === "true");
      setIsAuthenticated(true);
    }
  }, []);

  const login = (t: string, u: string, admin: boolean) => {
    localStorage.setItem("mudae_token", t);
    localStorage.setItem("mudae_username", u);
    localStorage.setItem("mudae_isAdmin", String(admin));
    setToken(t);
    setUsername(u);
    setIsAdmin(admin);
    setIsAuthenticated(true);
  };

  const logout = () => {
    localStorage.removeItem("mudae_token");
    localStorage.removeItem("mudae_username");
    localStorage.removeItem("mudae_isAdmin");
    setToken(null);
    setUsername(null);
    setIsAdmin(false);
    setIsAuthenticated(false);
    setLocation("/login");
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, token, username, isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
