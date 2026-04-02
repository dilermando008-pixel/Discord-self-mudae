import React from "react";
import { Link } from "wouter";
import { Sword, LogOut, Activity } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme-context";
import { useLogout, useGetBotStatus } from "@workspace/api-client-react";
import { Button } from "./ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, logout } = useAuth();
  const { theme } = useTheme();
  const { mutate: doLogout } = useLogout();

  const { data: statusData } = useGetBotStatus({
    query: {
      refetchInterval: 10000,
      enabled: isAuthenticated,
    }
  });

  const handleLogout = () => {
    doLogout(undefined, {
      onSettled: () => {
        logout();
      }
    });
  };

  const isAllActive = statusData?.status && Object.values(statusData.status).every(Boolean);
  const isAnyActive = statusData?.status && Object.values(statusData.status).some(Boolean);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-hidden">

      {/* Background layers */}
      <div className="fixed inset-0 z-0 pointer-events-none">

        {/* FULL-SCREEN ANIME SCENE — fills entire viewport */}
        {theme.bgImage && (
          <img
            key={theme.bgImage}
            src={`${import.meta.env.BASE_URL}images/${theme.bgImage}`}
            alt=""
            className="absolute inset-0 w-full h-full pointer-events-none select-none"
            style={{
              objectFit: "cover",
              objectPosition: "center",
              opacity: 0.55,
            }}
          />
        )}

        {/* Dark vignette overlay — keeps content readable */}
        <div
          className="absolute inset-0"
          style={{
            background: `
              linear-gradient(180deg,
                hsl(var(--background) / 0.72) 0%,
                hsl(var(--background) / 0.45) 40%,
                hsl(var(--background) / 0.45) 60%,
                hsl(var(--background) / 0.80) 100%
              ),
              radial-gradient(ellipse 130% 100% at 50% 50%,
                transparent 40%,
                hsl(var(--background) / 0.60) 100%
              )
            `,
          }}
        />

        {/* Theme color tint */}
        <div className="absolute inset-0 bg-primary/8 mix-blend-color" />

        {/* Top radial glow */}
        <div
          className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[80%] h-[50%] rounded-full blur-[160px]"
          style={{ background: theme.glowColor.replace("0.35", "0.09") }}
        />
        {/* Bottom-right accent glow */}
        <div
          className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full blur-[130px]"
          style={{ background: theme.accentGlow.replace("0.3", "0.07") }}
        />

        {/* CHARACTER — large, anchored to bottom-right */}
        {isAuthenticated && (
          <>
            {/* Glow halo behind character */}
            <div
              className="absolute bottom-0 right-0 pointer-events-none select-none"
              style={{
                width: "65vw",
                height: "80vh",
                background: `radial-gradient(ellipse 75% 65% at 65% 88%, ${theme.glowColor.replace("0.35", "0.32")} 0%, transparent 65%)`,
              }}
            />
            {/* Character container — imagem ancorada no topo, overflow corta a base transparente */}
            <div
              className="absolute top-16 right-0 pointer-events-none select-none overflow-hidden"
              style={{
                width: "clamp(300px, 52vw, 680px)",
                height: "calc(100vh - 4rem)",
                maskImage: "linear-gradient(35deg, transparent 0%, black 35%, black 100%)",
                WebkitMaskImage: "linear-gradient(35deg, transparent 0%, black 35%, black 100%)",
              }}
            >
              <img
                key={theme.image}
                src={`${import.meta.env.BASE_URL}images/${theme.image}`}
                alt=""
                className="absolute top-0 right-0"
                style={{
                  height: "100%",
                  width: "auto",
                  maxWidth: "none",
                  opacity: 0.68,
                  filter: `drop-shadow(0 0 32px ${theme.glowColor}) drop-shadow(0 0 64px ${theme.glowColor.replace("0.35", "0.22")})`,
                }}
              />
            </div>
          </>
        )}
      </div>

      {/* Floating particles */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {[...Array(10)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full sao-particle"
            style={{
              width: i % 3 === 0 ? "3px" : "2px",
              height: i % 3 === 0 ? "3px" : "2px",
              left: `${8 + i * 9}%`,
              top: `${20 + (i % 4) * 18}%`,
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${3.5 + (i % 3) * 0.8}s`,
              background: theme.particleColor,
              boxShadow: `0 0 6px ${theme.glowColor}`,
            }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-primary/15 bg-background/55 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">

          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center group-hover:bg-primary/20 group-hover:border-primary group-hover:shadow-[0_0_18px_hsl(var(--primary)/0.4)] transition-all">
              <Sword className="w-5 h-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="font-title font-bold text-lg leading-tight tracking-widest uppercase neon-text">
                Sword Art Online
              </span>
              <span className="text-[0.6rem] font-display text-muted-foreground uppercase tracking-[0.3em] leading-none">
                {theme.title} · Control System
              </span>
            </div>
          </Link>

          {isAuthenticated && (
            <div className="flex items-center gap-5">
              <div className="hidden md:flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary/60 border border-border/50">
                <Activity className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-[0.65rem] font-display uppercase tracking-widest text-muted-foreground">Status</span>
                <div className="flex items-center gap-1.5 ml-1">
                  <span className={`w-2 h-2 rounded-full animate-pulse ${
                    isAllActive
                      ? 'bg-primary shadow-[0_0_8px_hsl(var(--primary))]'
                      : isAnyActive
                      ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                      : 'bg-destructive shadow-[0_0_8px_hsl(var(--destructive))]'
                  }`} />
                  <span className="text-xs font-bold text-foreground">
                    {isAllActive ? "ÓTIMO" : isAnyActive ? "PARCIAL" : "INATIVO"}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <LogOut className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline text-xs font-display tracking-widest uppercase">Sair</span>
              </Button>
            </div>
          )}
        </div>

        {/* Bottom accent line */}
        <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      </header>

      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
