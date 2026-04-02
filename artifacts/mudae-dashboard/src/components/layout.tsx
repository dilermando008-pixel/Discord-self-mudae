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
        {/* Background image with theme tint */}
        <div
          className="absolute inset-0 opacity-25 bg-cover bg-center"
          style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/cyber-bg.png)` }}
        />
        {/* Theme color overlay tint */}
        <div className="absolute inset-0 bg-primary/10 mix-blend-color" />
        {/* Subtle grid */}
        <div className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: `linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />
        {/* Top glow */}
        <div
          className="absolute top-[-15%] left-1/2 -translate-x-1/2 w-[70%] h-[45%] rounded-full blur-[140px]"
          style={{ background: `${theme.glowColor.replace("0.35", "0.10")}` }}
        />
        {/* Bottom glow */}
        <div
          className="absolute bottom-[-20%] right-[-10%] w-[45%] h-[45%] rounded-full blur-[120px]"
          style={{ background: `${theme.accentGlow.replace("0.3", "0.08")}` }}
        />
        {/* Side glow */}
        <div
          className="absolute top-[40%] left-[-12%] w-[35%] h-[35%] rounded-full blur-[100px]"
          style={{ background: `${theme.glowColor.replace("0.35", "0.06")}` }}
        />
        {/* Character decorative images — multiple positions */}
        {isAuthenticated && (
          <>
            {/* Bottom-right — main character, larger */}
            <div
              className="absolute bottom-0 right-0 w-[340px] h-[500px] pointer-events-none select-none"
              style={{ opacity: 0.13 }}
            >
              <img
                src={`${import.meta.env.BASE_URL}images/${theme.image}`}
                alt={theme.name}
                className="w-full h-full object-contain object-bottom"
              />
            </div>
            {/* Bottom-left — mirrored, more faded */}
            <div
              className="absolute bottom-0 left-0 w-[260px] h-[390px] pointer-events-none select-none"
              style={{ opacity: 0.07, transform: "scaleX(-1)" }}
            >
              <img
                src={`${import.meta.env.BASE_URL}images/${theme.image}`}
                alt={theme.name}
                className="w-full h-full object-contain object-bottom"
              />
            </div>
            {/* Top-right corner — small, very faded, rotated */}
            <div
              className="absolute top-16 right-0 w-[180px] h-[260px] pointer-events-none select-none"
              style={{ opacity: 0.05, transform: "scaleX(-1) rotate(5deg)", transformOrigin: "top right" }}
            >
              <img
                src={`${import.meta.env.BASE_URL}images/${theme.image}`}
                alt={theme.name}
                className="w-full h-full object-contain object-top"
              />
            </div>
          </>
        )}
      </div>

      {/* Floating particles */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 rounded-full sao-particle"
            style={{
              left: `${10 + i * 11}%`,
              top: `${15 + (i % 3) * 25}%`,
              animationDelay: `${i * 0.6}s`,
              animationDuration: `${3 + (i % 3)}s`,
              background: theme.particleColor,
            }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-primary/15 bg-background/50 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">

          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center group-hover:bg-primary/20 group-hover:border-primary group-hover:shadow-[0_0_18px_hsl(var(--primary)/0.4)] transition-all relative">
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

        {/* Bottom accent line — themed */}
        <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      </header>

      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
