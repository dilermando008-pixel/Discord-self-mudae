import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  Pickaxe, RotateCw, Zap, Heart, Settings2, Server, Cpu,
  Save, Loader2, Plus, Trash2, ChevronDown, ChevronUp,
  Clock, List, Sparkles, ShieldCheck, Shield, User, LogOut, Hash, Terminal, KeyRound, Gem, Star, Palette, CheckCircle2, Tv,
  Ban, CircleCheck, ServerCrash, ShieldBan, Bell, BellRing, Trash, RefreshCw, Swords,
} from "lucide-react";
import { AnimePage } from "./anime-page";
import ViewerDashboard from "./viewer-dashboard";
import { useTheme } from "@/lib/theme-context";
import { THEMES, THEME_ORDER, type ThemeId } from "@/lib/themes";
import {
  useGetBotStatus, getGetBotStatusQueryKey,
  useToggleBot,
  useGetBotSettings, getGetBotSettingsQueryKey, useUpdateBotSettings,
  useGetConfig, getGetConfigQueryKey, useUpdateConfig,
  useListUsers, useCreateUser, useDeleteUser,
  useChangePassword,
} from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { formatUptime, cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type BotName = "autoClaim" | "autoGiro" | "autoKL" | "autoReact" | "autoSphere" | "autoSoul";

const ALL_KAKERA_TYPES = [
  { id: "kakeraP", label: "Roxo",      color: "text-purple-400",  bg: "bg-purple-500/20 border-purple-500/40",  value: "100 (grátis)" },
  { id: "kakeraB", label: "Azul",      color: "text-blue-400",    bg: "bg-blue-500/20 border-blue-500/40",      value: "101–150" },
  { id: "kakeraT", label: "Turquesa",  color: "text-teal-400",    bg: "bg-teal-500/20 border-teal-500/40",      value: "171–220" },
  { id: "kakeraG", label: "Verde",     color: "text-green-400",   bg: "bg-green-500/20 border-green-500/40",    value: "251–300" },
  { id: "kakeraY", label: "Amarelo",   color: "text-yellow-400",  bg: "bg-yellow-500/20 border-yellow-500/40",  value: "401–500" },
  { id: "kakeraO", label: "Laranja",   color: "text-orange-400",  bg: "bg-orange-500/20 border-orange-500/40",  value: "701–800" },
  { id: "kakeraR", label: "Vermelho",  color: "text-red-400",     bg: "bg-red-500/20 border-red-500/40",        value: "1401–1601" },
  { id: "kakeraW", label: "Arco-íris", color: "text-pink-400",    bg: "bg-pink-500/20 border-pink-500/40",      value: "3001–3100" },
  { id: "kakeraL", label: "Luz",       color: "text-white",       bg: "bg-white/10 border-white/30",            value: "~594" },
  { id: "kakera",  label: "Escuro",    color: "text-slate-400",   bg: "bg-slate-500/20 border-slate-500/40",    value: "Variável" },
  { id: "kakeraC", label: "Chaos",     color: "text-fuchsia-400", bg: "bg-fuchsia-500/20 border-fuchsia-500/40",value: "Aleatório" },
];

const BOTS: {
  id: BotName;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  glow: string;
  description: string;
}[] = [
  { id: "autoClaim", label: "Auto Claim", icon: Pickaxe, color: "text-cyan-400", glow: "shadow-[0_0_18px_rgba(34,211,238,0.4)]", description: "Reivindica personagens da sua WL automaticamente" },
  { id: "autoGiro", label: "Auto Giro", icon: RotateCw, color: "text-purple-400", glow: "shadow-[0_0_18px_rgba(192,132,252,0.4)]", description: "Envia o comando de giro no intervalo configurado" },
  { id: "autoKL", label: "Auto KL", icon: Zap, color: "text-yellow-400", glow: "shadow-[0_0_18px_rgba(250,204,21,0.4)]", description: "Envia $y e $kl automaticamente nos canais" },
  { id: "autoReact", label: "Kakera Chaos", icon: Heart, color: "text-pink-400", glow: "shadow-[0_0_18px_rgba(244,114,182,0.4)]", description: "Auto Kakera Chaos + $dk diário automático" },
  { id: "autoSphere", label: "Auto Sphere", icon: Gem, color: "text-emerald-400", glow: "shadow-[0_0_18px_rgba(52,211,153,0.4)]", description: "Clica em qualquer Ourosfera automaticamente" },
  { id: "autoSoul", label: "Auto Soul", icon: Star, color: "text-amber-400", glow: "shadow-[0_0_18px_rgba(251,191,36,0.4)]", description: "Substitui personagens acima do limite de soulkeys configurado automaticamente" },
];

export default function Dashboard() {
  const { isAuthenticated, username, isAdmin, isViewer, token, logout } = useAuth();

  if (isAuthenticated && isViewer) return <ViewerDashboard />;
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"bots" | "config" | "profile" | "accounts" | "tema" | "anime" | "servidores" | "alertas">("bots");
  const [unreadClaimCount, setUnreadClaimCount] = useState(0);

  const { data: statusData, isLoading: isStatusLoading } = useGetBotStatus({
    query: { refetchInterval: 5000, enabled: isAuthenticated },
  });

  const { data: settingsData, isLoading: isSettingsLoading } = useGetBotSettings({
    query: { enabled: isAuthenticated },
  });

  const apiBase = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/$/, "");

  useEffect(() => {
    if (!isAdmin || !isAuthenticated) return;
    const fetchUnread = async () => {
      try {
        const t = localStorage.getItem("mudae_token");
        const r = await fetch(`${apiBase}/api/admin/claim-notifications`, {
          headers: { Authorization: `Bearer ${t}` },
        });
        if (r.ok) {
          const d = await r.json();
          setUnreadClaimCount(d.unreadCount ?? 0);
        }
      } catch {}
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 5000);
    return () => clearInterval(interval);
  }, [isAdmin, isAuthenticated, apiBase]);

  const handleTabChange = useCallback((tab: typeof activeTab) => {
    setActiveTab(tab);
    if (tab === "alertas" && isAdmin) {
      setUnreadClaimCount(0);
      const t = localStorage.getItem("mudae_token");
      fetch(`${apiBase}/api/admin/claim-notifications/read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${t}` },
      }).catch(() => {});
    }
  }, [apiBase, isAdmin]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-title font-bold sao-title uppercase tracking-[0.15em]">Control System</h1>
          <p className="text-muted-foreground mt-1 font-mono text-sm">
            Bem-vindo, <span className="text-primary font-bold">{username}</span>
            {isAdmin && <span className="ml-2 text-accent text-xs font-display uppercase tracking-widest">[Admin]</span>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Card className="bg-secondary/40 border-primary/20 backdrop-blur-md rounded-lg py-2 px-4 flex items-center gap-3">
            <Server className="w-5 h-5 text-primary" />
            <div>
              <p className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">Tempo Ativo</p>
              <p className="font-mono text-base leading-none font-bold">{isStatusLoading ? "..." : formatUptime(statusData?.uptime || 0)}</p>
            </div>
          </Card>
          <Card className="bg-secondary/40 border-accent/20 backdrop-blur-md rounded-lg py-2 px-4 flex items-center gap-3">
            <Cpu className="w-5 h-5 text-accent" />
            <div>
              <p className="text-[0.6rem] uppercase tracking-widest text-muted-foreground">Ativos</p>
              <p className="font-mono text-base leading-none font-bold">{isStatusLoading ? "..." : `${statusData?.activeCount ?? 0} / 6`}</p>
            </div>
          </Card>
          <Button variant="outline" size="sm" onClick={logout} className="gap-2">
            <LogOut className="w-4 h-4" /> Sair
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border/40 flex-wrap">
        {(["bots", "config", "profile", "tema", "anime", ...(isAdmin ? ["accounts", "servidores", "alertas"] : [])] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => handleTabChange(tab as any)}
            className={cn(
              "px-4 py-2 text-sm font-display uppercase tracking-wider border-b-2 -mb-px transition-all duration-200 flex items-center gap-1.5 relative",
              activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab === "tema" && <Palette className="w-3.5 h-3.5" />}
            {tab === "anime" && <Tv className="w-3.5 h-3.5" />}
            {tab === "servidores" && <ShieldBan className="w-3.5 h-3.5" />}
            {tab === "alertas" && (
              <span className="relative">
                {unreadClaimCount > 0 ? <BellRing className="w-3.5 h-3.5 text-amber-400" /> : <Bell className="w-3.5 h-3.5" />}
                {unreadClaimCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-amber-500 text-black text-[9px] font-bold rounded-full min-w-[14px] h-[14px] flex items-center justify-center px-0.5 leading-none">
                    {unreadClaimCount > 99 ? "99+" : unreadClaimCount}
                  </span>
                )}
              </span>
            )}
            {tab === "bots" ? "Bots"
              : tab === "config" ? "Configuração"
              : tab === "profile" ? "Minha Conta"
              : tab === "tema" ? "Tema"
              : tab === "anime" ? "Anime"
              : tab === "servidores" ? "Servidores"
              : tab === "alertas" ? "Alertas"
              : "Contas"}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "bots" && (
          <motion.div key="bots" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-5"
          >
            {BOTS.map((bot, idx) => (
              <motion.div key={bot.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.08 }}>
                <BotCard bot={bot} isActive={statusData?.status?.[bot.id] ?? false} isLoading={isStatusLoading}
                  settings={settingsData} isSettingsLoading={isSettingsLoading} queryClient={queryClient} />
              </motion.div>
            ))}
          </motion.div>
        )}

        {activeTab === "config" && (
          <motion.div key="config" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <ConfigSection queryClient={queryClient} />
          </motion.div>
        )}

        {activeTab === "profile" && (
          <motion.div key="profile" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <ProfileSection username={username || ""} isAdmin={isAdmin} />
          </motion.div>
        )}

        {activeTab === "accounts" && isAdmin && (
          <motion.div key="accounts" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <AccountsSection currentUser={username || ""} />
          </motion.div>
        )}

        {activeTab === "tema" && (
          <motion.div key="tema" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <ThemeSection />
          </motion.div>
        )}
        {activeTab === "anime" && (
          <motion.div key="anime" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <AnimePage />
          </motion.div>
        )}
        {activeTab === "servidores" && isAdmin && (
          <motion.div key="servidores" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <ServerControlSection />
          </motion.div>
        )}
        {activeTab === "alertas" && isAdmin && (
          <motion.div key="alertas" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
            <ClaimNotificationsSection />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BotCard({ bot, isActive, isLoading, settings, isSettingsLoading, queryClient }: {
  bot: typeof BOTS[0]; isActive: boolean; isLoading: boolean;
  settings: any; isSettingsLoading: boolean; queryClient: any;
}) {
  const { mutate: toggleBot, isPending: isToggling } = useToggleBot();
  const { mutate: updateSettings, isPending: isSaving } = useUpdateBotSettings();
  const [expanded, setExpanded] = useState(false);

  const [localGiroInterval, setLocalGiroInterval] = useState("40000");
  const [localGiroCommand, setLocalGiroCommand] = useState("$wa");
  const [localGiroChannelConfigs, setLocalGiroChannelConfigs] = useState<Array<{ channelId: string; command: string; interval: number }>>([]);
  const [newGiroCh, setNewGiroCh] = useState("");
  const [newGiroCmd, setNewGiroCmd] = useState("$wa");
  const [newGiroInt, setNewGiroInt] = useState("40000");
  const [editingGiroIdx, setEditingGiroIdx] = useState<number | null>(null);
  const [localKlInterval, setLocalKlInterval] = useState("65000");
  const [localKlNumber, setLocalKlNumber] = useState("12000");
  const [localKlDelayArlp, setLocalKlDelayArlp] = useState("1500");
  const [localKlDelayReenvio, setLocalKlDelayReenvio] = useState("1500");
  const [localWl, setLocalWl] = useState("");
  const [localDk, setLocalDk] = useState(true);
  const [localChannels, setLocalChannels] = useState({ autoClaim: "", autoGiro: "", autoKL: "", autoReact: "", autoSphere: "", autoSoul: "", autoSoulWish: "" });
  const [localKakeraTypes, setLocalKakeraTypes] = useState<string[]>(ALL_KAKERA_TYPES.map(k => k.id));
  const [localSoulWishlist, setLocalSoulWishlist] = useState("");
  const [localSoulThreshold, setLocalSoulThreshold] = useState("5000");
  const [localSoulBlacklist, setLocalSoulBlacklist] = useState("");

  useEffect(() => {
    if (settings) {
      setLocalGiroInterval(String(settings.giroInterval ?? 40000));
      setLocalGiroCommand(settings.giroCommand ?? "$wa");
      setLocalGiroChannelConfigs((settings as any).giroChannelConfigs ?? []);
      setLocalKlInterval(String(settings.klInterval ?? 65000));
      setLocalKlNumber(String(settings.klNumber ?? 12000));
      setLocalKlDelayArlp(String(settings.klDelayArlp ?? 1500));
      setLocalKlDelayReenvio(String(settings.klDelayReenvio ?? 1500));
      setLocalWl(settings.wishlist ?? "");
      setLocalDk(settings.autoDk ?? true);
      setLocalSoulWishlist(settings.autoSoulWishlist ?? "");
      setLocalSoulThreshold(String(settings.soulKeysThreshold ?? 5000));
      setLocalSoulBlacklist(settings.soulKeysBlacklist ?? "");
      if (settings.channels) setLocalChannels({ autoClaim: "", autoGiro: "", autoKL: "", autoReact: "", autoSphere: "", autoSoul: "", autoSoulWish: "", ...settings.channels });
      if (settings.kakeraTypes) {
        setLocalKakeraTypes(settings.kakeraTypes.split(",").map((k: string) => k.trim()).filter(Boolean));
      }
    }
  }, [settings]);

  const handleToggle = (checked: boolean) => {
    queryClient.setQueryData(getGetBotStatusQueryKey(), (old: any) => {
      if (!old) return old;
      return { ...old, status: { ...old.status, [bot.id]: checked }, activeCount: old.activeCount + (checked ? 1 : -1) };
    });
    toggleBot({ botName: bot.id }, { onSettled: () => queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() }) });
  };

  const save = (patch: object) => {
    updateSettings({ data: patch }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetBotSettingsQueryKey() }) });
  };

  const Icon = bot.icon;

  const channelValue = localChannels[bot.id as keyof typeof localChannels];

  return (
    <Card className={cn("transition-all duration-400 border", isActive ? `border-primary/40 ${bot.glow} bg-secondary/30` : "border-border/30 bg-secondary/10")}>
      <CardContent className="p-5">
        {/* Top row */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={cn("p-2.5 rounded-xl transition-all duration-400", isActive ? `bg-secondary/80 ${bot.color} ${bot.glow}` : "bg-background text-muted-foreground border border-border/50")}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base leading-none">{bot.label}</h3>
              <p className="text-xs text-muted-foreground mt-1 leading-none">{bot.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isActive ? "default" : "outline"} className={cn("text-xs", isActive && "bg-primary/20 text-primary border-primary/40")}>
              {isLoading ? "..." : isActive ? "ON" : "OFF"}
            </Badge>
            <Switch checked={isActive} onCheckedChange={handleToggle} disabled={isToggling || isLoading} />
          </div>
        </div>

        {/* Expand settings */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between text-xs text-muted-foreground hover:text-foreground transition-colors pt-3 border-t border-border/30 mt-1"
        >
          <span className="uppercase tracking-widest font-display flex items-center gap-1.5">
            <Settings2 className="w-3.5 h-3.5" /> Configurações
          </span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
              <div className="pt-4 space-y-4">

                {/* Channels — todos os bots exceto autoSoul (usa campo próprio) */}
                <div className={cn("space-y-1.5", bot.id === "autoSoul" && "hidden")}>
                  <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5" /> Canais (IDs separados por vírgula)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={channelValue}
                      onChange={(e) => setLocalChannels(prev => ({ ...prev, [bot.id]: e.target.value }))}
                      className="font-mono text-sm h-8"
                      placeholder="123456789, 987654321..."
                    />
                    <Button size="sm" className="h-8 px-3" onClick={() => save({ channels: { ...localChannels, [bot.id]: channelValue } })} disabled={isSaving}>
                      {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Múltiplos canais separados por vírgula</p>
                </div>

                {/* Auto Giro: global settings + multi-canal */}
                {bot.id === "autoGiro" && (
                  <>
                    {/* Modo ativo indicator */}
                    {localGiroChannelConfigs.length > 0 ? (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/30 text-xs text-purple-300">
                        <RotateCw className="w-3.5 h-3.5 shrink-0" />
                        <span>Modo <strong>Multi-canal ativo</strong> — {localGiroChannelConfigs.length} canal(is) com configs individuais. As configurações globais abaixo são ignoradas.</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/40 border border-border/20 text-xs text-muted-foreground">
                        <Settings2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Modo <strong>Global ativo</strong> — todos os canais usam o mesmo comando e intervalo.</span>
                      </div>
                    )}

                    {/* Configurações globais */}
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5" /> Comando global
                      </label>
                      <div className="flex gap-2">
                        <Input value={localGiroCommand} onChange={(e) => setLocalGiroCommand(e.target.value)} className="font-mono text-sm h-8" placeholder="$wa" />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ giroCommand: localGiroCommand })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Ex: $wa, $w, $wg</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" /> Intervalo global (ms)
                      </label>
                      <div className="flex gap-2">
                        <Input type="number" value={localGiroInterval} onChange={(e) => setLocalGiroInterval(e.target.value)} className="font-mono text-sm h-8" placeholder="40000" min={5000} />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ giroInterval: Number(localGiroInterval) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Tempo em ms entre cada envio</p>
                    </div>

                    {/* Separador Multi-canal */}
                    <div className="pt-1">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="h-px flex-1 bg-border/30" />
                        <span className="text-[10px] uppercase tracking-widest text-purple-400 font-display flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Multi-canal
                        </span>
                        <div className="h-px flex-1 bg-border/30" />
                      </div>
                      <p className="text-[11px] text-muted-foreground mb-3">Configure um comando e intervalo diferente para cada canal. Quando há entradas aqui, o modo global é ignorado.</p>

                      {/* Lista de configs por canal */}
                      {localGiroChannelConfigs.length > 0 && (
                        <div className="space-y-1.5 mb-3">
                          {localGiroChannelConfigs.map((cfg, idx) => (
                            <div key={idx} className="group flex items-center gap-2 p-2 rounded-lg bg-background/40 border border-border/30 hover:border-purple-500/30 transition-colors">
                              {editingGiroIdx === idx ? (
                                <>
                                  <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                  <Input
                                    value={cfg.channelId}
                                    onChange={(e) => setLocalGiroChannelConfigs(prev => prev.map((c, i) => i === idx ? { ...c, channelId: e.target.value } : c))}
                                    className="font-mono text-xs h-7 flex-1"
                                    placeholder="ID do canal"
                                  />
                                  <Input
                                    value={cfg.command}
                                    onChange={(e) => setLocalGiroChannelConfigs(prev => prev.map((c, i) => i === idx ? { ...c, command: e.target.value } : c))}
                                    className="font-mono text-xs h-7 w-20"
                                    placeholder="$wa"
                                  />
                                  <Input
                                    type="number"
                                    value={cfg.interval}
                                    onChange={(e) => setLocalGiroChannelConfigs(prev => prev.map((c, i) => i === idx ? { ...c, interval: Number(e.target.value) } : c))}
                                    className="font-mono text-xs h-7 w-24"
                                    placeholder="40000"
                                    min={5000}
                                  />
                                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-green-400" onClick={() => setEditingGiroIdx(null)}>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Hash className="w-3 h-3 text-muted-foreground/50 shrink-0" />
                                  <span className="font-mono text-xs text-foreground/80 flex-1 truncate">{cfg.channelId}</span>
                                  <span className="font-mono text-xs text-purple-300 bg-purple-500/10 px-1.5 py-0.5 rounded shrink-0">{cfg.command}</span>
                                  <span className="font-mono text-xs text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded shrink-0">{cfg.interval}ms</span>
                                  <button className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground" onClick={() => setEditingGiroIdx(idx)}>
                                    <Settings2 className="w-3 h-3" />
                                  </button>
                                  <button className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-400" onClick={() => setLocalGiroChannelConfigs(prev => prev.filter((_, i) => i !== idx))}>
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Formulário para adicionar */}
                      <div className="flex gap-2 flex-wrap">
                        <div className="flex items-center gap-1 flex-1 min-w-[140px]">
                          <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <Input value={newGiroCh} onChange={(e) => setNewGiroCh(e.target.value)} className="font-mono text-xs h-7" placeholder="ID do canal" />
                        </div>
                        <Input value={newGiroCmd} onChange={(e) => setNewGiroCmd(e.target.value)} className="font-mono text-xs h-7 w-20" placeholder="$wa" />
                        <Input type="number" value={newGiroInt} onChange={(e) => setNewGiroInt(e.target.value)} className="font-mono text-xs h-7 w-24" placeholder="40000" min={5000} />
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-purple-400 border-purple-500/30 hover:bg-purple-500/10"
                          onClick={() => {
                            if (!newGiroCh.trim() || !newGiroCmd.trim() || !newGiroInt) return;
                            setLocalGiroChannelConfigs(prev => [...prev, { channelId: newGiroCh.trim(), command: newGiroCmd.trim(), interval: Number(newGiroInt) }]);
                            setNewGiroCh(""); setNewGiroCmd("$wa"); setNewGiroInt("40000");
                          }}
                          disabled={!newGiroCh.trim()}
                        >
                          <Plus className="w-3 h-3" /> Adicionar
                        </Button>
                      </div>

                      {/* Botão salvar multi-giro */}
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          className="gap-1.5 h-8"
                          onClick={() => save({ giroChannelConfigs: localGiroChannelConfigs } as any)}
                          disabled={isSaving}
                        >
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          Salvar Multi-canal ({localGiroChannelConfigs.length})
                        </Button>
                        {localGiroChannelConfigs.length > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 h-8 text-muted-foreground hover:text-red-400"
                            onClick={() => { setLocalGiroChannelConfigs([]); save({ giroChannelConfigs: [] } as any); }}
                            disabled={isSaving}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Limpar (volta modo global)
                          </Button>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {/* Auto KL — todos os timings */}
                {bot.id === "autoKL" && (
                  <div className="space-y-3">
                    {/* Preview do fluxo */}
                    <div className="p-3 rounded-md bg-yellow-500/10 border border-yellow-500/20 space-y-1.5">
                      <p className="text-[11px] text-yellow-300 font-mono flex items-center gap-1.5">
                        <Zap className="w-3 h-3 shrink-0" /> Fluxo de execução (por canal):
                      </p>
                      <p className="text-[11px] text-yellow-200 font-mono pl-3">→ Envia <strong>$kl {localKlNumber}</strong> a cada <strong>{localKlInterval}ms</strong></p>
                      <p className="text-[11px] text-yellow-200 font-mono pl-3">→ Se Mudae pedir confirmação: envia <strong>y</strong></p>
                      <p className="text-[11px] text-yellow-200 font-mono pl-3">→ Se "muitos pins": envia <strong>$arlp</strong> + aguarda <strong>{localKlDelayArlp}ms</strong> + reenvia <strong>$kl</strong></p>
                      <p className="text-[11px] text-yellow-200 font-mono pl-3">→ Se cooldown/🛑: aguarda <strong>{localKlDelayReenvio}ms</strong> + reenvia <strong>$kl</strong></p>
                    </div>

                    {/* Loop interval */}
                    <div className="space-y-1">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" /> Intervalo do loop (ms)
                      </label>
                      <div className="flex gap-2">
                        <Input type="number" value={localKlInterval} onChange={(e) => setLocalKlInterval(e.target.value)} className="font-mono text-sm h-8" placeholder="65000" min={5000} />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ klInterval: Number(localKlInterval) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Tempo entre cada envio do $kl (ex: 65000 = 65s)</p>
                    </div>

                    {/* Número do $kl */}
                    <div className="space-y-1">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" /> Número do $kl
                      </label>
                      <div className="flex gap-2">
                        <Input type="number" value={localKlNumber} onChange={(e) => setLocalKlNumber(e.target.value)} className="font-mono text-sm h-8" placeholder="12000" min={1} />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ klNumber: Number(localKlNumber) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Enviará: <span className="font-mono text-yellow-300">$kl {localKlNumber}</span></p>
                    </div>

                    {/* Delay $arlp */}
                    <div className="space-y-1">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" /> Delay após $arlp (ms)
                      </label>
                      <div className="flex gap-2">
                        <Input type="number" value={localKlDelayArlp} onChange={(e) => setLocalKlDelayArlp(e.target.value)} className="font-mono text-sm h-8" placeholder="1500" min={200} />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ klDelayArlp: Number(localKlDelayArlp) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Pausa antes de reenviar $kl após liberar pins</p>
                    </div>

                    {/* Delay reenvio */}
                    <div className="space-y-1">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" /> Delay de reenvio (ms)
                      </label>
                      <div className="flex gap-2">
                        <Input type="number" value={localKlDelayReenvio} onChange={(e) => setLocalKlDelayReenvio(e.target.value)} className="font-mono text-sm h-8" placeholder="1500" min={200} />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ klDelayReenvio: Number(localKlDelayReenvio) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Pausa antes de reenviar $kl em cooldown ou reação 🛑</p>
                    </div>
                  </div>
                )}

                {/* Auto Claim: wishlist */}
                {bot.id === "autoClaim" && (
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                      <List className="w-3.5 h-3.5" /> Wishlist (WL)
                    </label>
                    <div className="flex gap-2">
                      <Input value={localWl} onChange={(e) => setLocalWl(e.target.value)} className="font-mono text-sm h-8" placeholder="nome1, nome2, nome3..." />
                      <Button size="sm" className="h-8 px-3" onClick={() => save({ wishlist: localWl })} disabled={isSaving}>
                        {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Nomes separados por vírgula. Só reivindica personagens desta lista.</p>
                  </div>
                )}

                {/* Auto Soul: canal de 5000 + wishlist de substituição */}
                {bot.id === "autoSoul" && (
                  <div className="space-y-4">
                    {/* Info box */}
                    <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/20 space-y-1.5">
                      <p className="text-[11px] text-amber-300 font-mono flex items-center gap-1.5">
                        <Star className="w-3 h-3 shrink-0" /> Como funciona:
                      </p>
                      <p className="text-[11px] text-amber-200 font-mono pl-3">→ A cada <strong>2 horas</strong> envia <span className="text-amber-300 font-bold">$wly!=</span> no canal configurado</p>
                      <p className="text-[11px] text-amber-200 font-mono pl-3">→ Lê a resposta do Mudae e detecta personagens com <strong>Soulkeys ≥ 5000</strong></p>
                      <p className="text-[11px] text-amber-200 font-mono pl-3">→ Remove cada um com <span className="text-amber-300 font-bold">$wr [personagem]</span></p>
                      <p className="text-[11px] text-amber-200 font-mono pl-3">→ Adiciona substituto da lista com <span className="text-amber-300 font-bold">$fwl [personagem]</span></p>
                    </div>

                    {/* Canal de wish/unwish */}
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5" /> Canal de wish/unwish (onde enviar $wr e $fwl)
                      </label>
                      <div className="flex gap-2">
                        <Input
                          value={localChannels.autoSoulWish}
                          onChange={(e) => setLocalChannels(prev => ({ ...prev, autoSoulWish: e.target.value }))}
                          className="font-mono text-sm h-8"
                          placeholder="ID do canal onde o bot envia $wr e $fwl"
                        />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ channels: { ...localChannels } })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Canal onde serão enviados os comandos <span className="font-mono text-amber-300">$wr</span> e <span className="font-mono text-amber-300">$fwl</span> (pode ser diferente do canal de monitoramento acima)</p>
                    </div>

                    {/* Threshold de soulkeys */}
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5" /> Limite de soulkeys para trocar
                      </label>
                      <div className="flex gap-2">
                        <Input
                          type="number"
                          value={localSoulThreshold}
                          onChange={(e) => setLocalSoulThreshold(e.target.value)}
                          className="font-mono text-sm h-8"
                          placeholder="5000"
                          min={1}
                        />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ soulKeysThreshold: Number(localSoulThreshold) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Personagens com soulkeys <strong>≥ este valor</strong> serão removidos e substituídos</p>
                    </div>

                    {/* Lista de personagens substitutos */}
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <List className="w-3.5 h-3.5" /> Personagens substitutos (fila de wish)
                      </label>
                      <div className="flex gap-2">
                        <Input
                          value={localSoulWishlist}
                          onChange={(e) => setLocalSoulWishlist(e.target.value)}
                          className="font-mono text-sm h-8"
                          placeholder="personagem1, personagem2, personagem3..."
                        />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ autoSoulWishlist: localSoulWishlist })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Quando um personagem atingir o limite configurado, o bot adicionará o próximo desta lista que ainda não estiver na wish</p>
                    </div>

                    {/* Blacklist — personagens protegidos */}
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" /> Personagens protegidos (não remover)
                      </label>
                      <div className="flex gap-2">
                        <Input
                          value={localSoulBlacklist}
                          onChange={(e) => setLocalSoulBlacklist(e.target.value)}
                          className="font-mono text-sm h-8"
                          placeholder="personagem1, personagem2..."
                        />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ soulKeysBlacklist: localSoulBlacklist })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Personagens desta lista <strong>nunca serão removidos</strong>, mesmo que ultrapassem o limite de soulkeys</p>
                    </div>
                  </div>
                )}

                {/* Auto React Kakera: auto dk + seleção de tipos */}
                {bot.id === "autoReact" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-background/50 border border-border/40">
                      <div>
                        <p className="text-sm font-mono font-bold flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-pink-400" /> Auto $dk
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Envia $dk quando kakera auto estiver ativo</p>
                      </div>
                      <Switch checked={localDk} onCheckedChange={(v) => { setLocalDk(v); save({ autoDk: v }); }} disabled={isSaving} />
                    </div>

                    {/* Seleção de tipos de kakera */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" /> Tipos de Kakera
                        </label>
                        <div className="flex gap-1">
                          <button onClick={() => setLocalKakeraTypes(ALL_KAKERA_TYPES.map(k => k.id))}
                            className="text-[10px] text-primary hover:text-primary/80 font-mono uppercase tracking-wider">Todos</button>
                          <span className="text-muted-foreground text-[10px]">/</span>
                          <button onClick={() => setLocalKakeraTypes([])}
                            className="text-[10px] text-muted-foreground hover:text-foreground font-mono uppercase tracking-wider">Nenhum</button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_KAKERA_TYPES.map((kt) => {
                          const selected = localKakeraTypes.includes(kt.id);
                          return (
                            <button
                              key={kt.id}
                              onClick={() => setLocalKakeraTypes(prev =>
                                prev.includes(kt.id)
                                  ? prev.filter(k => k !== kt.id)
                                  : [...prev, kt.id]
                              )}
                              className={cn(
                                "px-2 py-1 rounded-md border transition-all duration-150 text-left",
                                selected ? `${kt.bg} ${kt.color} font-bold` : "bg-background border-border/30 text-muted-foreground opacity-50"
                              )}
                            >
                              <div className="text-[11px] font-mono">{kt.label}</div>
                              <div className="text-[9px] opacity-70 font-normal">{kt.value}</div>
                            </button>
                          );
                        })}
                      </div>
                      <Button size="sm" className="h-7 px-3 text-xs w-full" onClick={() => save({ kakeraTypes: localKakeraTypes.join(",") })} disabled={isSaving}>
                        {isSaving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                        Salvar seleção de kakera
                      </Button>
                    </div>
                  </div>
                )}

              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

function ConfigSection({ queryClient }: { queryClient: any }) {
  const { data: configData, isLoading } = useGetConfig({ query: {} });
  const { mutate: updateConfig, isPending } = useUpdateConfig();
  const [userKey, setUserKey] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [saved, setSaved] = useState(false);

  const hasToken = !!(configData as any)?.hasToken;

  const handleSave = () => {
    if (!userKey.trim()) return;
    updateConfig({ data: { userKey } }, {
      onSuccess: () => {
        setSaved(true);
        setUserKey("");
        setTimeout(() => setSaved(false), 3000);
        queryClient.invalidateQueries({ queryKey: getGetConfigQueryKey() });
      },
    });
  };

  return (
    <Card className="border-accent/20 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-accent to-primary" />
      <CardHeader className="flex flex-row items-center gap-3 pb-3 border-b border-border/30 pl-8">
        <div className="p-2 rounded-lg bg-accent/10 text-accent"><Settings2 className="w-5 h-5" /></div>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <CardTitle className="text-xl neon-text-accent">Configuração Global</CardTitle>
            {!isLoading && (
              <span className={cn(
                "text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full border",
                hasToken
                  ? "bg-green-500/10 text-green-400 border-green-500/30"
                  : "bg-destructive/10 text-destructive border-destructive/30"
              )}>
                {hasToken ? "✓ Token configurado" : "⚠ Sem token"}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground font-mono">Token do usuário Discord — usado por todos os bots</p>
        </div>
      </CardHeader>
      <CardContent className="pt-6 pl-8 space-y-4">
        {hasToken && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 max-w-xl">
            <ShieldCheck className="w-4 h-4 text-green-400 shrink-0" />
            <p className="text-sm text-green-300 font-mono">Token salvo com segurança no banco de dados. Para substituir, cole o novo token abaixo.</p>
          </div>
        )}
        <div className="space-y-2 max-w-xl">
          <label className="text-xs font-display uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" /> {hasToken ? "Substituir Token" : "Token do Usuário Discord"}
          </label>
          <div className="relative">
            <Input
              value={userKey}
              onChange={(e) => setUserKey(e.target.value)}
              type={showToken ? "text" : "password"}
              className="font-mono text-sm bg-background/50 border-accent/20 pr-10"
              placeholder={isLoading ? "Carregando..." : hasToken ? "Cole aqui para substituir o token atual" : "Cole seu token Discord aqui"}
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showToken
                ? <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 4.411m0 0L21 21" /></svg>
                : <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
              }
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Token privado — nunca exibido após salvo. Nunca compartilhe com ninguém.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={isPending || isLoading || !userKey.trim()} className="gap-2">
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {hasToken ? "Substituir Token" : "Salvar Token"}
          </Button>
          {saved && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-green-400 font-mono">
              ✓ Token salvo com segurança
            </motion.span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function AccountsSection({ currentUser }: { currentUser: string }) {
  const { data: usersData, isLoading, refetch } = useListUsers({ query: {} });
  const { mutate: createUser, isPending: isCreating } = useCreateUser();
  const { mutate: deleteUser, isPending: isDeleting } = useDeleteUser();

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [newIsViewer, setNewIsViewer] = useState(false);
  const [newViewerGuildId, setNewViewerGuildId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [togglingAdmin, setTogglingAdmin] = useState<string | null>(null);
  const [togglingEnabled, setTogglingEnabled] = useState<string | null>(null);

  const apiBase = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/$/, "");
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("mudae_token") : null;
  const authHeaders = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const handleCreate = () => {
    setError(""); setSuccess("");
    if (!newUsername) { setError("Preencha o nome de usuário."); return; }
    if (newIsViewer && !newViewerGuildId) { setError("Conta viewer requer o ID do servidor."); return; }
    createUser(
      { data: { username: newUsername, password: newPassword || undefined, isAdmin: newIsViewer ? false : newIsAdmin, isViewer: newIsViewer, viewerGuildId: newIsViewer ? newViewerGuildId : undefined } as any },
      {
        onSuccess: () => {
          setSuccess(`Conta '${newUsername}' criada!`);
          setNewUsername(""); setNewPassword(""); setNewIsAdmin(false); setNewIsViewer(false); setNewViewerGuildId("");
          refetch();
        },
        onError: (e: any) => setError(e?.response?.data?.error || "Erro ao criar conta."),
      }
    );
  };

  const handleToggleAdmin = async (username: string, currentIsAdmin: boolean) => {
    setTogglingAdmin(username);
    try {
      const r = await fetch(`${apiBase}/api/admin/users/${username}/is-admin`, {
        method: "PATCH", headers: authHeaders,
        body: JSON.stringify({ isAdmin: !currentIsAdmin }),
      });
      if (!r.ok) { const d = await r.json(); setError(d.error || "Erro ao alterar admin"); }
      else { setSuccess(`Admin ${!currentIsAdmin ? "concedido a" : "removido de"} ${username}`); refetch(); }
    } catch { setError("Erro de rede"); }
    setTogglingAdmin(null);
  };

  const handleToggleEnabled = async (username: string, currentEnabled: boolean) => {
    setTogglingEnabled(username);
    try {
      const r = await fetch(`${apiBase}/api/admin/users/${username}/enabled`, {
        method: "PATCH", headers: authHeaders,
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
      if (!r.ok) { const d = await r.json(); setError(d.error || "Erro ao alterar status"); }
      else { setSuccess(`Conta ${username} ${!currentEnabled ? "ativada" : "desativada"}`); refetch(); }
    } catch { setError("Erro de rede"); }
    setTogglingEnabled(null);
  };

  const users: Array<{ username: string; isAdmin: boolean; isViewer?: boolean; viewerGuildId?: string; enabled: boolean; createdAt: string }> = usersData?.users || [];
  const isSelf = (u: string) => u === currentUser;
  const isProtected = (u: string) => u === "Ban";

  return (
    <div className="space-y-6">
      <Card className="border-primary/20">
        <CardHeader className="flex flex-row items-center gap-3 pb-3 border-b border-border/30">
          <div className="p-2 rounded-lg bg-primary/10 text-primary"><Plus className="w-5 h-5" /></div>
          <CardTitle className="text-lg neon-text">Nova Conta</CardTitle>
        </CardHeader>
        <CardContent className="pt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-widest text-muted-foreground">Usuário</label>
              <Input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="nome do usuário" className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-widest text-muted-foreground">Senha <span className="normal-case text-muted-foreground/60">(opcional)</span></label>
              <Input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" placeholder="Deixe vazio para sem senha" className="font-mono" />
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex items-center gap-3">
              <Switch checked={newIsViewer} onCheckedChange={(v) => { setNewIsViewer(v); if (v) setNewIsAdmin(false); }} />
              <label className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Tv className="w-4 h-4 text-primary" /> Conta Viewer (monitor de servidor)
              </label>
            </div>
            {!newIsViewer && (
              <div className="flex items-center gap-3">
                <Switch checked={newIsAdmin} onCheckedChange={setNewIsAdmin} />
                <label className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-accent" /> Permissão de Admin
                </label>
              </div>
            )}
          </div>
          {newIsViewer && (
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-widest text-muted-foreground">ID do Servidor (Guild ID)</label>
              <Input value={newViewerGuildId} onChange={(e) => setNewViewerGuildId(e.target.value)} placeholder="ex: 123456789012345678" className="font-mono" />
              <p className="text-[10px] text-muted-foreground/60">Esta conta só poderá ver atividades neste servidor.</p>
            </div>
          )}
          {error && <p className="text-sm text-destructive font-mono">{error}</p>}
          {success && <p className="text-sm text-green-400 font-mono">{success}</p>}
          <Button onClick={handleCreate} disabled={isCreating} className="gap-2">
            {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Criar Conta
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/30">
        <CardHeader className="flex flex-row items-center gap-3 pb-3 border-b border-border/30">
          <div className="p-2 rounded-lg bg-secondary text-muted-foreground"><User className="w-5 h-5" /></div>
          <CardTitle className="text-lg">Contas Registradas</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground py-4">
              <Loader2 className="w-4 h-4 animate-spin" /> Carregando...
            </div>
          ) : (
            <div className="space-y-2">
              {users.map((u) => (
                <div
                  key={u.username}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-xl border transition-all duration-200",
                    !u.enabled && !isSelf(u.username) && !isProtected(u.username)
                      ? "bg-background/20 border-border/20 opacity-60"
                      : "bg-background/40 border-border/30"
                  )}
                >
                  {/* Avatar + info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn(
                      "w-9 h-9 rounded-full border flex items-center justify-center font-bold text-sm uppercase shrink-0",
                      u.isAdmin ? "bg-accent/10 border-accent/40 text-accent" : "bg-primary/10 border-primary/30 text-primary"
                    )}>
                      {u.username[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold flex items-center gap-2 flex-wrap">
                        {u.username}
                        {isSelf(u.username) && <span className="text-[10px] text-accent uppercase tracking-widest font-display">(você)</span>}
                        {isProtected(u.username) && <span className="text-[10px] text-amber-400 uppercase tracking-widest font-display">principal</span>}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {u.isAdmin
                          ? <span className="text-[10px] text-accent flex items-center gap-0.5"><ShieldCheck className="w-2.5 h-2.5" /> Admin</span>
                          : u.isViewer
                          ? <span className="text-[10px] text-primary flex items-center gap-0.5"><Tv className="w-2.5 h-2.5" /> Viewer</span>
                          : <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><User className="w-2.5 h-2.5" /> Usuário</span>
                        }
                        {u.isViewer && u.viewerGuildId && (
                          <span className="text-[10px] text-muted-foreground font-mono flex items-center gap-0.5">
                            <Server className="w-2.5 h-2.5" /> {u.viewerGuildId}
                          </span>
                        )}
                        <span className="text-muted-foreground/40 text-[10px]">·</span>
                        {(u.enabled ?? true)
                          ? <span className="text-[10px] text-emerald-400 flex items-center gap-0.5"><CircleCheck className="w-2.5 h-2.5" /> Ativo</span>
                          : <span className="text-[10px] text-red-400 flex items-center gap-0.5"><Ban className="w-2.5 h-2.5" /> Desativado</span>
                        }
                      </div>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    {/* Toggle Admin — apenas conta principal "Ban" pode alterar */}
                    {!isSelf(u.username) && !isProtected(u.username) && currentUser === "Ban" && (
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[9px] uppercase tracking-widest text-muted-foreground font-display">Admin</span>
                        {togglingAdmin === u.username
                          ? <Loader2 className="w-4 h-4 animate-spin text-accent" />
                          : <Switch
                              checked={u.isAdmin}
                              onCheckedChange={() => handleToggleAdmin(u.username, u.isAdmin)}
                              className="scale-75"
                            />
                        }
                      </div>
                    )}

                    {/* Toggle Enabled */}
                    {!isSelf(u.username) && !isProtected(u.username) && (
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[9px] uppercase tracking-widest text-muted-foreground font-display">Ativo</span>
                        {togglingEnabled === u.username
                          ? <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                          : <Switch
                              checked={u.enabled ?? true}
                              onCheckedChange={() => handleToggleEnabled(u.username, u.enabled ?? true)}
                              className="scale-75"
                            />
                        }
                      </div>
                    )}

                    {/* Delete */}
                    {!isSelf(u.username) && !isProtected(u.username) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive border-destructive/30 hover:bg-destructive/10"
                        onClick={() => {
                          setError(""); setSuccess("");
                          deleteUser({ username: u.username }, {
                            onSuccess: () => { setSuccess(`Conta '${u.username}' excluída.`); refetch(); },
                            onError: (e: any) => setError(e?.response?.data?.error || "Erro ao excluir."),
                          });
                        }}
                        disabled={isDeleting}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ProfileSection({ username, isAdmin }: { username: string; isAdmin: boolean }) {
  const { mutate: changePassword, isPending } = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = () => {
    setError(""); setSuccess("");
    if (!newPassword) { setError("Nova senha não pode ser vazia."); return; }
    if (newPassword !== confirmPassword) { setError("As senhas não coincidem."); return; }
    changePassword(
      { data: { currentPassword: currentPassword || undefined, newPassword } },
      {
        onSuccess: () => {
          setSuccess("Senha alterada com sucesso!");
          setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
          setTimeout(() => setSuccess(""), 3000);
        },
        onError: (e: any) => setError(e?.response?.data?.error || "Erro ao alterar senha."),
      }
    );
  };

  return (
    <div className="max-w-lg space-y-6">
      <Card className="border-primary/20 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-primary to-accent" />
        <CardHeader className="flex flex-row items-center gap-3 pb-3 border-b border-border/30 pl-8">
          <div className="p-2 rounded-lg bg-primary/10 text-primary"><User className="w-5 h-5" /></div>
          <div>
            <CardTitle className="text-xl neon-text">Minha Conta</CardTitle>
            <p className="text-sm text-muted-foreground font-mono">
              {username}
              {isAdmin && <span className="ml-2 text-accent text-xs uppercase tracking-widest">[Admin]</span>}
            </p>
          </div>
        </CardHeader>
        <CardContent className="pt-6 pl-8 space-y-5">
          <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20">
            <KeyRound className="w-4 h-4 text-primary shrink-0" />
            <p className="text-sm text-muted-foreground">Aqui você pode definir ou alterar sua senha de acesso.</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-display uppercase tracking-widest text-muted-foreground">Senha Atual</label>
              <Input
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                type="password"
                placeholder="Deixe vazio se ainda não tiver senha"
                className="font-mono bg-background/50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-display uppercase tracking-widest text-muted-foreground">Nova Senha</label>
              <Input
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                type="password"
                placeholder="••••••••"
                className="font-mono bg-background/50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-display uppercase tracking-widest text-muted-foreground">Confirmar Nova Senha</label>
              <Input
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                type="password"
                placeholder="••••••••"
                className="font-mono bg-background/50"
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive font-mono">{error}</p>}
          {success && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-green-400 font-mono">
              ✓ {success}
            </motion.p>
          )}

          <Button onClick={handleChange} disabled={isPending || !newPassword} className="gap-2">
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar Nova Senha
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function ThemeSection() {
  const { themeId, setTheme, isLoading } = useTheme();
  const [hoveredId, setHoveredId] = useState<ThemeId | null>(null);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-primary/10 border border-primary/30">
          <Palette className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-title font-bold sao-title uppercase tracking-widest">Escolha seu Tema</h2>
          <p className="text-sm text-muted-foreground font-mono mt-0.5">
            Personalize o visual do painel de acordo com seu personagem favorito
          </p>
        </div>
      </div>

      {/* Active theme banner — full cinematic showcase */}
      {(() => {
        const active = THEMES[themeId];
        return (
          <motion.div
            key={themeId}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="relative rounded-2xl overflow-hidden border"
            style={{
              borderColor: `hsl(${active.primary} / 0.6)`,
              boxShadow: `0 0 60px ${active.glowColor}, 0 0 120px ${active.glowColor.replace("0.35","0.10")}`,
              minHeight: "280px",
            }}
          >
            {/* Full background gradient */}
            <div className="absolute inset-0" style={{ background: active.bgGradient }} />
            {/* Scanlines */}
            <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 2px, hsl(${active.primary}) 2px, hsl(${active.primary}) 3px)` }} />
            {/* Corner brackets */}
            {[["top-0 left-0","border-t-2 border-l-2 rounded-tl-2xl"],["top-0 right-0","border-t-2 border-r-2 rounded-tr-2xl"],["bottom-0 left-0","border-b-2 border-l-2 rounded-bl-2xl"],["bottom-0 right-0","border-b-2 border-r-2 rounded-br-2xl"]].map(([pos, cls], i) => (
              <div key={i} className={`absolute ${pos} w-6 h-6 ${cls} z-20`} style={{ borderColor: `hsl(${active.primary})` }} />
            ))}

            <div className="relative z-10 flex items-stretch min-h-[280px]">
              {/* Left: info */}
              <div className="flex-1 p-8 flex flex-col justify-center gap-3 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-display uppercase tracking-[0.3em] text-muted-foreground">Tema Ativo</span>
                  <CheckCircle2 className="w-3.5 h-3.5" style={{ color: `hsl(${active.primary})` }} />
                </div>
                <h3 className="font-title text-5xl font-black uppercase tracking-widest leading-none" style={{ color: `hsl(${active.primary})`, textShadow: `0 0 30px ${active.glowColor}, 0 0 60px ${active.glowColor.replace("0.35","0.15")}` }}>
                  {active.name}
                </h3>
                <p className="text-base font-display uppercase tracking-[0.2em] font-semibold" style={{ color: `hsl(${active.accent})` }}>
                  {active.title}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mt-1">
                  {active.description}
                </p>
                {/* Color palette strip */}
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] font-display uppercase tracking-widest text-muted-foreground">Paleta:</span>
                  {[active.primary, active.accent, active.secondary].map((c, i) => (
                    <div key={i} className="w-6 h-6 rounded-full border-2 border-white/20" style={{ background: `hsl(${c})`, boxShadow: i === 0 ? `0 0 10px ${active.glowColor}` : undefined }} />
                  ))}
                </div>
              </div>

              {/* Right: large character art */}
              <div className="relative flex-shrink-0 flex items-end justify-center overflow-hidden" style={{ width: "clamp(180px, 28%, 320px)" }}>
                {/* Character glow halo */}
                <div className="absolute bottom-0 inset-x-0 h-full" style={{ background: `radial-gradient(ellipse 80% 60% at 50% 90%, ${active.glowColor.replace("0.35","0.25")} 0%, transparent 70%)` }} />
                <motion.img
                  key={themeId}
                  initial={{ opacity: 0, scale: 0.92, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  src={`${import.meta.env.BASE_URL}images/${active.image}`}
                  alt={active.name}
                  className="relative z-10 w-full h-full object-contain object-bottom"
                  style={{
                    maxHeight: "300px",
                    filter: `drop-shadow(0 0 20px ${active.glowColor}) drop-shadow(0 0 40px ${active.glowColor.replace("0.35","0.15")})`,
                    maskImage: "linear-gradient(to right, transparent 0%, black 15%, black 100%), linear-gradient(to bottom, transparent 0%, black 8%, black 100%)",
                    WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 15%, black 100%), linear-gradient(to bottom, transparent 0%, black 8%, black 100%)",
                    maskComposite: "intersect",
                    WebkitMaskComposite: "source-in",
                  }}
                />
              </div>
            </div>
          </motion.div>
        );
      })()}

      {/* Theme grid — tall cards showing full character body */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {THEME_ORDER.map((tid) => {
          const t = THEMES[tid];
          const isActive = themeId === tid;
          const isHovered = hoveredId === tid;
          return (
            <motion.button
              key={tid}
              onClick={() => !isLoading && setTheme(tid)}
              onMouseEnter={() => setHoveredId(tid)}
              onMouseLeave={() => setHoveredId(null)}
              whileHover={{ scale: 1.03, y: -4 }}
              whileTap={{ scale: 0.97 }}
              className="relative rounded-2xl overflow-hidden border text-left transition-all duration-300 group flex flex-col"
              style={{
                borderColor: isActive ? `hsl(${t.primary})` : (isHovered ? `hsl(${t.primary} / 0.7)` : `hsl(${t.primary} / 0.20)`),
                background: `linear-gradient(180deg, hsl(${t.background}) 0%, hsl(${t.secondary}) 100%)`,
                boxShadow: isActive
                  ? `0 0 35px ${t.glowColor}, 0 0 70px ${t.glowColor.replace("0.35","0.12")}, inset 0 0 30px ${t.glowColor.replace("0.35","0.04")}`
                  : isHovered ? `0 8px 40px ${t.glowColor.replace("0.35","0.25")}` : undefined,
                minHeight: "320px",
              }}
            >
              {/* Active indicator badge */}
              {isActive && (
                <motion.div
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  className="absolute top-2.5 left-2.5 z-30 px-2 py-0.5 rounded-full flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest"
                  style={{ background: `hsl(${t.primary})`, color: "hsl(0 0% 5%)" }}
                >
                  <CheckCircle2 className="w-3 h-3" /> Ativo
                </motion.div>
              )}

              {/* Corner brackets */}
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 rounded-tl-2xl z-10" style={{ borderColor: `hsl(${t.primary})` }} />
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 rounded-tr-2xl z-10" style={{ borderColor: `hsl(${t.primary})` }} />

              {/* Character art — full body visible, object-contain */}
              <div className="relative flex-1 overflow-hidden flex items-end justify-center" style={{ minHeight: "220px" }}>
                {/* Background radial glow */}
                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{
                    background: `radial-gradient(ellipse 80% 70% at 50% 100%, ${t.glowColor.replace("0.35", isActive || isHovered ? "0.22" : "0.10")} 0%, transparent 70%)`,
                  }}
                />
                {/* Subtle scanlines on hover */}
                {isHovered && (
                  <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 2px, hsl(${t.primary}) 2px, hsl(${t.primary}) 3px)` }} />
                )}
                <img
                  src={`${import.meta.env.BASE_URL}images/${t.image}`}
                  alt={t.name}
                  className="relative z-10 w-full object-contain transition-all duration-500 group-hover:scale-105"
                  style={{
                    height: "220px",
                    objectPosition: "center bottom",
                    filter: `drop-shadow(0 4px 16px ${t.glowColor.replace("0.35","0.5")})`,
                  }}
                />
                {/* Bottom fade into card info */}
                <div className="absolute bottom-0 left-0 right-0 h-16 z-20" style={{ background: `linear-gradient(to top, hsl(${t.secondary}), transparent)` }} />
              </div>

              {/* Info strip */}
              <div className="relative z-10 px-3 pb-3 pt-1">
                <h4
                  className="font-title text-lg font-black uppercase tracking-widest leading-tight"
                  style={{ color: `hsl(${t.primary})`, textShadow: `0 0 12px ${t.glowColor}` }}
                >
                  {t.name}
                </h4>
                <p className="text-[10px] font-display uppercase tracking-widest truncate mt-0.5" style={{ color: `hsl(${t.accent})` }}>
                  {t.title}
                </p>
                <div
                  className="mt-2.5 w-full py-1.5 rounded-lg text-[10px] font-display uppercase tracking-widest text-center font-bold transition-all duration-200"
                  style={{
                    background: isActive ? `hsl(${t.primary})` : `hsl(${t.primary} / 0.12)`,
                    color: isActive ? "hsl(0 0% 5%)" : `hsl(${t.primary})`,
                    border: `1px solid hsl(${t.primary} / ${isActive ? "1" : "0.35"})`,
                  }}
                >
                  {isActive ? "✓ Selecionado" : "Selecionar"}
                </div>
              </div>

              {/* Bottom brackets */}
              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 rounded-bl-2xl z-10" style={{ borderColor: `hsl(${t.primary})` }} />
              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 rounded-br-2xl z-10" style={{ borderColor: `hsl(${t.primary})` }} />
            </motion.button>
          );
        })}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-3 py-4">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground font-display uppercase tracking-widest">Aplicando tema...</span>
        </div>
      )}
    </div>
  );
}

// ── Aba Alertas de Claim (Admin only) ───────────────────────────────────────

interface ClaimNotif {
  id: string;
  username: string;
  characterName: string;
  channelId: string;
  guildId: string;
  superada: boolean;
  claimedAt: number;
  read: boolean;
}

function ClaimNotificationsSection() {
  const [notifs, setNotifs] = useState<ClaimNotif[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  const apiBase = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/$/, "");
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("mudae_token") : null;
  const authHeaders: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

  const loadNotifs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${apiBase}/api/admin/claim-notifications`, { headers: authHeaders });
      if (r.ok) {
        const d = await r.json();
        setNotifs(d.notifications ?? []);
        setError(null);
      } else {
        const d = await r.json().catch(() => ({}));
        setError(d.error ?? `Erro ${r.status}`);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
      setLastRefresh(Date.now());
    }
  }, [apiBase, token]);

  useEffect(() => {
    loadNotifs();
    const interval = setInterval(() => loadNotifs(true), 5000);
    return () => clearInterval(interval);
  }, [loadNotifs]);

  const clearAll = async () => {
    setClearing(true);
    try {
      await fetch(`${apiBase}/api/admin/claim-notifications`, { method: "DELETE", headers: authHeaders });
      setNotifs([]);
    } catch {}
    setClearing(false);
  };

  function formatTime(ts: number): string {
    const d = new Date(ts);
    const now = Date.now();
    const diff = now - ts;
    if (diff < 60000) return `${Math.floor(diff / 1000)}s atrás`;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}min atrás`;
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

  const userColors: Record<string, string> = {};
  const COLOR_POOL = [
    "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
    "text-purple-400 bg-purple-500/10 border-purple-500/30",
    "text-amber-400 bg-amber-500/10 border-amber-500/30",
    "text-pink-400 bg-pink-500/10 border-pink-500/30",
    "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    "text-blue-400 bg-blue-500/10 border-blue-500/30",
    "text-orange-400 bg-orange-500/10 border-orange-500/30",
    "text-teal-400 bg-teal-500/10 border-teal-500/30",
  ];
  let colorIdx = 0;
  function getUserColor(username: string): string {
    if (!userColors[username]) {
      userColors[username] = COLOR_POOL[colorIdx % COLOR_POOL.length];
      colorIdx++;
    }
    return userColors[username];
  }

  const unread = notifs.filter(n => !n.read).length;

  return (
    <div className="space-y-5">
      {/* Header card */}
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <BellRing className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg uppercase tracking-widest text-amber-400">Alertas de Claim</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Notificações em tempo real de cada <span className="text-cyan-400 font-bold">Auto Claim</span> bem-sucedido.
                  Atualiza automaticamente a cada 5 segundos.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => loadNotifs()}
                disabled={loading}
                className="h-8 gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
                Atualizar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                disabled={clearing || notifs.length === 0}
                className="h-8 gap-1.5 text-muted-foreground hover:text-red-400"
              >
                {clearing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash className="w-3.5 h-3.5" />}
                Limpar
              </Button>
            </div>
          </div>

          {/* Stats bar */}
          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-amber-500/15">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-mono font-black text-amber-400">{notifs.length}</span>
              <span className="text-xs text-muted-foreground uppercase tracking-widest">total</span>
            </div>
            <div className="h-8 w-px bg-border/40" />
            <div className="flex items-center gap-2">
              <span className="text-2xl font-mono font-black text-primary">{unread}</span>
              <span className="text-xs text-muted-foreground uppercase tracking-widest">não lidos</span>
            </div>
            <div className="h-8 w-px bg-border/40" />
            <div className="flex items-center gap-2">
              <span className="text-2xl font-mono font-black text-emerald-400">
                {[...new Set(notifs.map(n => n.username))].length}
              </span>
              <span className="text-xs text-muted-foreground uppercase tracking-widest">usuários</span>
            </div>
            <div className="ml-auto text-[10px] text-muted-foreground font-mono">
              Atualizado {formatTime(lastRefresh)}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notificações */}
      <Card className="border-border/30 bg-secondary/10">
        <CardContent className="p-4">
          {error && (
            <p className="text-xs text-red-400 font-mono flex items-center gap-1.5 mb-3">
              <ServerCrash className="w-3.5 h-3.5" /> {error}
            </p>
          )}

          {loading && notifs.length === 0 ? (
            <div className="flex items-center gap-3 py-8 justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground font-display uppercase tracking-widest">Carregando...</span>
            </div>
          ) : notifs.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <Bell className="w-12 h-12 text-muted-foreground/30 mx-auto" />
              <p className="text-sm text-muted-foreground font-display uppercase tracking-widest">Nenhum claim registrado</p>
              <p className="text-xs text-muted-foreground">Os alertas aparecem aqui em tempo real quando um bot faz um claim</p>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {notifs.map((n, idx) => {
                  const colorClass = getUserColor(n.username);
                  const [textCol, bgCol, borderCol] = colorClass.split(" ");
                  return (
                    <motion.div
                      key={n.id}
                      initial={{ opacity: 0, y: -8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.2, delay: idx < 5 ? idx * 0.03 : 0 }}
                      className={cn(
                        "flex items-start gap-3 p-3 rounded-xl border transition-all duration-300",
                        n.read
                          ? "bg-secondary/20 border-border/20 opacity-70"
                          : "bg-amber-500/5 border-amber-500/20"
                      )}
                    >
                      {/* User badge */}
                      <div className={cn("px-2.5 py-1 rounded-lg border text-xs font-bold font-mono shrink-0 mt-0.5", bgCol, borderCol, textCol)}>
                        {n.username}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Swords className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="font-bold text-sm truncate">{n.characterName}</span>
                          {n.superada && (
                            <Badge variant="outline" className="text-[9px] border-yellow-500/40 text-yellow-400 bg-yellow-500/10 px-1.5 py-0 h-4 shrink-0">
                              Superada
                            </Badge>
                          )}
                          {!n.read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground font-mono">
                          <span title="Canal">#{n.channelId}</span>
                          {n.guildId && <span title="Servidor">🏠 {n.guildId}</span>}
                        </div>
                      </div>

                      {/* Timestamp */}
                      <div className="text-[11px] text-muted-foreground font-mono shrink-0 text-right">
                        {formatTime(n.claimedAt)}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Aba Servidores (Admin only) ─────────────────────────────────────────────

interface ServerClaimBlock {
  serverId: string;
  label: string;
  blocked: boolean;
  createdAt: string;
}

function ServerControlSection() {
  const [servers, setServers] = useState<ServerClaimBlock[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [newServerId, setNewServerId] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const apiBase = ((import.meta as any).env?.VITE_API_URL ?? "").replace(/\/$/, "");
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("mudae_token") : null;
  const authHeaders: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const loadServers = useCallback(async () => {
    setLoadingData(true);
    setError(null);
    try {
      const r = await fetch(`${apiBase}/api/admin/server-claim-blocks`, { headers: authHeaders });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.error ?? `Erro ${r.status}`);
      }
      setServers(await r.json());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingData(false);
    }
  }, [apiBase, token]);

  useEffect(() => { loadServers(); }, [loadServers]);

  const addServer = async () => {
    const id = newServerId.trim();
    if (!id) return;
    if (!/^\d{17,20}$/.test(id)) {
      setError("ID inválido — deve conter entre 17 e 20 dígitos numéricos.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const r = await fetch(`${apiBase}/api/admin/server-claim-blocks`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ serverId: id, label: newLabel.trim(), blocked: true }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Erro ao adicionar servidor");
      setServers(d);
      setNewServerId("");
      setNewLabel("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleBlocked = async (serverId: string, blocked: boolean) => {
    setTogglingId(serverId);
    setError(null);
    setServers(prev => prev.map(s => s.serverId === serverId ? { ...s, blocked } : s));
    try {
      const r = await fetch(`${apiBase}/api/admin/server-claim-blocks/${serverId}`, {
        method: "PATCH",
        headers: authHeaders,
        body: JSON.stringify({ blocked }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Erro ao atualizar");
      setServers(d);
    } catch (e: any) {
      setError(e.message);
      setServers(prev => prev.map(s => s.serverId === serverId ? { ...s, blocked: !blocked } : s));
    } finally {
      setTogglingId(null);
    }
  };

  const deleteServer = async (serverId: string) => {
    setDeletingId(serverId);
    setError(null);
    try {
      const r = await fetch(`${apiBase}/api/admin/server-claim-blocks/${serverId}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Erro ao remover");
      setServers(d);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="border-red-500/20 bg-red-500/5">
        <CardContent className="p-5">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
              <ShieldBan className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg uppercase tracking-widest text-red-400">Controle de Servidores</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Gerencie quais servidores Discord têm o <span className="text-cyan-400 font-bold">Auto Claim desabilitado</span>.
                Quando um servidor está bloqueado, o bot ignora completamente qualquer personagem nele — nenhuma wishlist é verificada e nenhum claim é feito.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Formulário de adição */}
      <Card className="border-border/30 bg-secondary/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display uppercase tracking-widest flex items-center gap-2">
            <Plus className="w-4 h-4 text-primary" />
            Adicionar Servidor
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 space-y-1">
              <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5" /> ID do Servidor
              </label>
              <Input
                value={newServerId}
                onChange={e => { setNewServerId(e.target.value); setError(null); }}
                placeholder="ex: 123456789012345678"
                className="font-mono text-sm h-9"
                onKeyDown={e => e.key === "Enter" && addServer()}
              />
            </div>
            <div className="flex-1 space-y-1">
              <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5" /> Nome (opcional)
              </label>
              <Input
                value={newLabel}
                onChange={e => setNewLabel(e.target.value)}
                placeholder="ex: Servidor da Galera"
                className="text-sm h-9"
                onKeyDown={e => e.key === "Enter" && addServer()}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={addServer} disabled={saving || !newServerId.trim()} className="h-9 gap-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                Bloquear
              </Button>
            </div>
          </div>
          {error && (
            <p className="text-xs text-red-400 font-mono flex items-center gap-1.5">
              <ServerCrash className="w-3.5 h-3.5 shrink-0" /> {error}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Lista de servidores */}
      <Card className="border-border/30 bg-secondary/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-display uppercase tracking-widest flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ShieldBan className="w-4 h-4 text-primary" />
              Servidores Gerenciados
            </span>
            <Badge variant="outline" className="text-xs font-mono">
              {servers.filter(s => s.blocked).length} bloqueado{servers.filter(s => s.blocked).length !== 1 ? "s" : ""}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingData ? (
            <div className="flex items-center gap-3 py-6 justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground font-display uppercase tracking-widest">Carregando...</span>
            </div>
          ) : servers.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <CircleCheck className="w-10 h-10 text-green-400/50 mx-auto" />
              <p className="text-sm text-muted-foreground font-display uppercase tracking-widest">Nenhum servidor gerenciado</p>
              <p className="text-xs text-muted-foreground">Auto Claim está liberado em todos os servidores</p>
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence mode="popLayout">
                {servers.map((server, idx) => (
                  <motion.div
                    key={server.serverId}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12, height: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.04 }}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border transition-all duration-300",
                      server.blocked
                        ? "bg-red-500/8 border-red-500/25"
                        : "bg-green-500/8 border-green-500/20"
                    )}
                  >
                    {/* Status icon */}
                    <div className={cn("p-2 rounded-lg shrink-0", server.blocked ? "bg-red-500/15" : "bg-green-500/15")}>
                      {server.blocked
                        ? <Ban className="w-4 h-4 text-red-400" />
                        : <CircleCheck className="w-4 h-4 text-green-400" />
                      }
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">
                        {server.label || <span className="text-muted-foreground italic">Sem nome</span>}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground truncate">{server.serverId}</p>
                    </div>

                    {/* Badge de status */}
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] uppercase tracking-widest shrink-0 hidden sm:flex",
                        server.blocked
                          ? "border-red-500/40 text-red-400 bg-red-500/10"
                          : "border-green-500/40 text-green-400 bg-green-500/10"
                      )}
                    >
                      {server.blocked ? "Bloqueado" : "Liberado"}
                    </Badge>

                    {/* Toggle */}
                    <Switch
                      checked={!server.blocked}
                      onCheckedChange={checked => toggleBlocked(server.serverId, !checked)}
                      disabled={togglingId === server.serverId}
                      title={server.blocked ? "Liberar Auto Claim neste servidor" : "Bloquear Auto Claim neste servidor"}
                    />

                    {/* Delete */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 shrink-0"
                      onClick={() => deleteServer(server.serverId)}
                      disabled={deletingId === server.serverId}
                      title="Remover da lista"
                    >
                      {deletingId === server.serverId
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : <Trash2 className="w-4 h-4" />
                      }
                    </Button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info box */}
      <Card className="border-border/20 bg-background/40">
        <CardContent className="p-4">
          <div className="space-y-2">
            <p className="text-xs font-display uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Como funciona
            </p>
            <ul className="text-xs text-muted-foreground space-y-1 pl-1">
              <li className="flex items-start gap-2"><span className="text-red-400 shrink-0">⛔</span> <span>Servidor <strong>Bloqueado</strong>: Auto Claim completamente desabilitado — nenhum personagem será reivindicado, independente da wishlist</span></li>
              <li className="flex items-start gap-2"><span className="text-green-400 shrink-0">✅</span> <span>Servidor <strong>Liberado</strong>: Auto Claim funciona normalmente conforme a wishlist configurada</span></li>
              <li className="flex items-start gap-2"><span className="text-blue-400 shrink-0">⚡</span> <span>A mudança tem efeito <strong>imediato</strong> em todos os bots ativos</span></li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
