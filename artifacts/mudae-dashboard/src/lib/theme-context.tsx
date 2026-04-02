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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, token } = useAuth();
  const [themeId, setThemeId] = useState<ThemeId>("kirito");
  const [isLoading, setIsLoading] = useState(false);

  const fetchTheme = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/theme`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json() as { theme: ThemeId };
        const id = THEME_ORDER.includes(data.theme) ? data.theme : "kirito";
        setThemeId(id);
        applyTheme(THEMES[id]);
      }
    } catch {}
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchTheme();
    } else {
      applyTheme(THEMES.kirito);
      setThemeId("kirito");
    }
  }, [isAuthenticated, fetchTheme]);

  const setTheme = useCallback(async (id: ThemeId) => {
    setThemeId(id);
    applyTheme(THEMES[id]);
    setIsLoading(true);
    try {
      await fetch(`${import.meta.env.BASE_URL}api/theme`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: "include",
        body: JSON.stringify({ theme: id }),
      });
    } catch {}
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
