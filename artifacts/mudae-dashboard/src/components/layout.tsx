import React from "react";
import { Link } from "wouter";
import { Sword, LogOut, Activity } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLogout, useGetBotStatus } from "@workspace/api-client-react";
import { Button } from "./ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, logout } = useAuth();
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
        {/* Background image with SAO blue tint */}
        <div
          className="absolute inset-0 opacity-25 bg-cover bg-center"
          style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/cyber-bg.png)` }}
        />
        {/* Blue overlay tint to shift the image toward SAO palette */}
        <div className="absolute inset-0 bg-primary/10 mix-blend-color" />
        {/* Subtle SAO grid */}
        <div className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: `linear-gradient(hsl(207 100% 55%) 1px, transparent 1px), linear-gradient(90deg, hsl(207 100% 55%) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />
        {/* Blue top glow — Aincrad sky */}
        <div className="absolute top-[-15%] left-1/2 -translate-x-1/2 w-[70%] h-[45%] rounded-full bg-primary/10 blur-[140px]" />
        {/* Orange bottom glow — Aincrad lower floors */}
        <div className="absolute bottom-[-20%] right-[-10%] w-[45%] h-[45%] rounded-full bg-accent/8 blur-[120px]" />
        {/* Side blue accent */}
        <div className="absolute top-[40%] left-[-12%] w-[35%] h-[35%] rounded-full bg-primary/6 blur-[100px]" />
      </div>

      {/* Floating particles */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 rounded-full bg-primary/40 sao-particle"
            style={{
              left: `${10 + i * 11}%`,
              top: `${15 + (i % 3) * 25}%`,
              animationDelay: `${i * 0.6}s`,
              animationDuration: `${3 + (i % 3)}s`,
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
                Control System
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

        {/* Bottom accent line — SAO blue bar */}
        <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      </header>

      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
