import React from "react";
import { Link } from "wouter";
import { Terminal, LogOut, Activity } from "lucide-react";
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
      <div
        className="fixed inset-0 z-0 opacity-20 bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/cyber-bg.png)` }}
      />
      <div className="fixed top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/10 blur-[120px] pointer-events-none z-0" />
      <div className="fixed bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-accent/10 blur-[120px] pointer-events-none z-0" />

      <header className="relative z-10 border-b border-border/50 bg-background/60 backdrop-blur-xl supports-[backdrop-filter]:bg-background/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center group-hover:bg-primary/20 group-hover:border-primary group-hover:shadow-[0_0_15px_hsl(var(--primary)/0.3)] transition-all">
              <Terminal className="w-5 h-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold text-lg leading-tight tracking-widest uppercase neon-text">Mudae</span>
              <span className="text-[0.65rem] font-sans text-muted-foreground uppercase tracking-widest leading-none">Painel de Controle</span>
            </div>
          </Link>

          {isAuthenticated && (
            <div className="flex items-center gap-6">
              <div className="hidden md:flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary/50 border border-border/50">
                <Activity className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</span>
                <div className="flex items-center gap-1.5 ml-2">
                  <span className={`w-2 h-2 rounded-full ${isAllActive ? 'bg-primary shadow-[0_0_8px_hsl(var(--primary))]' : isAnyActive ? 'bg-yellow-500 shadow-[0_0_8px_#eab308]' : 'bg-destructive shadow-[0_0_8px_hsl(var(--destructive))]'} animate-pulse`} />
                  <span className="text-xs font-bold text-foreground">
                    {isAllActive ? "ÓTIMO" : isAnyActive ? "PARCIAL" : "INATIVO"}
                  </span>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={handleLogout} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                <LogOut className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Sair</span>
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
