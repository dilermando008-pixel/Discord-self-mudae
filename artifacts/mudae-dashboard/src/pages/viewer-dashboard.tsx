import React, { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  LogOut, RotateCw, Pickaxe, Heart, Gem, Star, Zap, RefreshCw,
  Server, Hash, User, Clock, Filter,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ActivityType = "giro" | "claim" | "react" | "sphere" | "soul" | "kl";

interface ActivityEntry {
  id: string;
  type: ActivityType;
  guildId: string;
  channelId: string;
  discordUsername: string;
  discordUserId: string;
  botOwner: string;
  detail?: string;
  timestamp: number;
}

const TYPE_CONFIG: Record<ActivityType, { label: string; icon: React.ComponentType<{ className?: string }>; color: string; bg: string }> = {
  giro:   { label: "Auto Giro",   icon: RotateCw, color: "text-purple-400",  bg: "bg-purple-500/15 border-purple-500/30" },
  claim:  { label: "Auto Claim",  icon: Pickaxe,  color: "text-cyan-400",    bg: "bg-cyan-500/15 border-cyan-500/30" },
  react:  { label: "Auto React",  icon: Heart,    color: "text-pink-400",    bg: "bg-pink-500/15 border-pink-500/30" },
  sphere: { label: "Auto Sphere", icon: Gem,      color: "text-emerald-400", bg: "bg-emerald-500/15 border-emerald-500/30" },
  soul:   { label: "Auto Soul",   icon: Star,     color: "text-amber-400",   bg: "bg-amber-500/15 border-amber-500/30" },
  kl:     { label: "Auto KL",     icon: Zap,      color: "text-yellow-400",  bg: "bg-yellow-500/15 border-yellow-500/30" },
};

const ALL_TYPES: ActivityType[] = ["giro", "claim", "react", "sphere", "soul", "kl"];

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export default function ViewerDashboard() {
  const { username, viewerGuildId, logout, token } = useAuth();
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<Set<ActivityType>>(new Set(ALL_TYPES));
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  const apiBase = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/$/, "");

  const fetchActivity = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const types = [...selectedTypes].join(",");
      const res = await fetch(`${apiBase}/api/viewer/activity?types=${types}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { activities: ActivityEntry[] };
        setActivities(data.activities ?? []);
        setLastUpdated(Date.now());
      }
    } catch {}
    setIsLoading(false);
  }, [token, apiBase, selectedTypes]);

  useEffect(() => {
    fetchActivity();
    const id = setInterval(fetchActivity, 5000);
    return () => clearInterval(id);
  }, [fetchActivity]);

  const toggleType = (type: ActivityType) => {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        if (next.size > 1) next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedTypes.size === ALL_TYPES.length) {
      setSelectedTypes(new Set([ALL_TYPES[0]]));
    } else {
      setSelectedTypes(new Set(ALL_TYPES));
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-6">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <h1 className="text-xl font-bold neon-text font-display tracking-widest uppercase">Monitor de Servidor</h1>
            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
              <Server className="w-3 h-3" />
              <span className="font-mono">{viewerGuildId || "—"}</span>
              <span className="text-muted-foreground/40">·</span>
              <User className="w-3 h-3" />
              <span className="font-mono">{username}</span>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={logout} className="gap-2 text-muted-foreground hover:text-destructive">
            <LogOut className="w-4 h-4" /> Sair
          </Button>
        </motion.div>

        {/* Filters */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Card className="border-border/30">
            <CardHeader className="pb-3 pt-4 flex flex-row items-center gap-2">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <CardTitle className="text-sm text-muted-foreground uppercase tracking-widest font-display">Filtrar por tipo</CardTitle>
            </CardHeader>
            <CardContent className="pb-4">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={toggleAll}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs border font-display tracking-wider transition-all",
                    selectedTypes.size === ALL_TYPES.length
                      ? "bg-primary/20 border-primary/50 text-primary"
                      : "bg-background/40 border-border/30 text-muted-foreground hover:border-border/60"
                  )}
                >
                  Todos
                </button>
                {ALL_TYPES.map((type) => {
                  const cfg = TYPE_CONFIG[type];
                  const Icon = cfg.icon;
                  const active = selectedTypes.has(type);
                  return (
                    <button
                      key={type}
                      onClick={() => toggleType(type)}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-xs border font-display tracking-wider transition-all flex items-center gap-1.5",
                        active ? cn(cfg.bg, cfg.color) : "bg-background/40 border-border/30 text-muted-foreground hover:border-border/60"
                      )}
                    >
                      <Icon className="w-3 h-3" /> {cfg.label}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Activity Feed */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="border-border/30">
            <CardHeader className="pb-3 pt-4 flex flex-row items-center justify-between">
              <CardTitle className="text-sm text-muted-foreground uppercase tracking-widest font-display flex items-center gap-2">
                <Clock className="w-4 h-4" /> Atividade em tempo real
                {isLoading && <RefreshCw className="w-3 h-3 animate-spin opacity-50" />}
              </CardTitle>
              <div className="flex items-center gap-3">
                {lastUpdated && (
                  <span className="text-[10px] text-muted-foreground font-mono">
                    Atualizado {formatTime(lastUpdated)}
                  </span>
                )}
                <Badge variant="secondary" className="text-xs font-mono">
                  {activities.length} evento{activities.length !== 1 ? "s" : ""}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pb-4">
              {activities.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground text-sm">
                  <div className="w-12 h-12 rounded-full bg-muted/20 flex items-center justify-center mx-auto mb-3">
                    <Clock className="w-5 h-5 opacity-40" />
                  </div>
                  <p>Nenhuma atividade registrada ainda.</p>
                  <p className="text-xs mt-1 text-muted-foreground/60">Os eventos aparecerão aqui assim que os bots agirem.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                  {activities.map((entry) => {
                    const cfg = TYPE_CONFIG[entry.type] ?? TYPE_CONFIG.giro;
                    const Icon = cfg.icon;
                    return (
                      <motion.div
                        key={entry.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2 }}
                        className={cn("rounded-xl border p-3 flex items-start gap-3", cfg.bg)}
                      >
                        {/* Icon */}
                        <div className={cn("mt-0.5 shrink-0", cfg.color)}>
                          <Icon className="w-4 h-4" />
                        </div>

                        {/* Content */}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={cn("text-xs font-bold font-display tracking-wider uppercase", cfg.color)}>
                              {cfg.label}
                            </span>
                            {entry.detail && (
                              <span className="text-xs text-foreground/80 font-mono truncate max-w-[180px]">
                                {entry.detail}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 flex-wrap text-[10px] text-muted-foreground font-mono">
                            <span className="flex items-center gap-1">
                              <Hash className="w-2.5 h-2.5" />
                              {entry.channelId}
                            </span>
                            <span className="flex items-center gap-1">
                              <User className="w-2.5 h-2.5" />
                              {entry.discordUsername}
                              {entry.discordUserId && (
                                <span className="text-muted-foreground/50">({entry.discordUserId})</span>
                              )}
                            </span>
                            <span className="text-muted-foreground/50">conta: {entry.botOwner}</span>
                          </div>
                        </div>

                        {/* Timestamp */}
                        <div className="shrink-0 text-right text-[10px] text-muted-foreground font-mono">
                          <div>{formatTime(entry.timestamp)}</div>
                          <div className="text-muted-foreground/50">{formatDate(entry.timestamp)}</div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

      </div>
    </div>
  );
}
