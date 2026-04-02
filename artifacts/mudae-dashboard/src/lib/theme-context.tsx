import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { THEMES, THEME_ORDER, applyTheme, type ThemeId, type CharacterTheme } from "./themes";
import { useAuth } from "./auth";

interface ThemeContextValue {
  themeId: ThemeId;
  theme: CharacterTheme;
  setTheme: (id: ThemeId) => void;
  isLoading: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: "kirito",
  theme: THEMES.kirito,
  setTheme: () => {},
  isLoading: false,
});

const LS_KEY = "mudae_theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, token, username } = useAuth();
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const stored = localStorage.getItem(LS_KEY);
    return (stored && THEME_ORDER.includes(stored as ThemeId)) ? stored as ThemeId : "kirito";
  });
  const [isLoading, setIsLoading] = useState(false);

  const fetchTheme = useCallback(async () => {
    if (!isAuthenticated || !token) return;
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/theme`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { theme: ThemeId };
        const id = (THEME_ORDER.includes(data.theme as ThemeId)) ? data.theme as ThemeId : "kirito";
        localStorage.setItem(LS_KEY, id);
        setThemeId(id);
        applyTheme(THEMES[id]);
      }
    } catch {}
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchTheme();
    } else if (!isAuthenticated) {
      applyTheme(THEMES.kirito);
      setThemeId("kirito");
      localStorage.removeItem(LS_KEY);
    }
  }, [isAuthenticated, token, fetchTheme]);

  // Re-fetch when username changes (different user logged in)
  useEffect(() => {
    if (username) fetchTheme();
  }, [username]); // eslint-disable-line react-hooks/exhaustive-deps

  const setTheme = useCallback(async (id: ThemeId) => {
    setThemeId(id);
    applyTheme(THEMES[id]);
    localStorage.setItem(LS_KEY, id);
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/theme`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ theme: id }),
      });
      if (!res.ok) {
        console.warn("[Theme] Falha ao salvar tema:", await res.text());
      }
    } catch (e) {
      console.warn("[Theme] Erro de rede ao salvar tema:", e);
    }
    setIsLoading(false);
  }, [token]);

  return (
    <ThemeContext.Provider value={{ themeId, theme: THEMES[themeId], setTheme, isLoading }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
