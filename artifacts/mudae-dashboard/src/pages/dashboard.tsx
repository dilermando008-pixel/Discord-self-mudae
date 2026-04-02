import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  Pickaxe, RotateCw, Zap, Heart, Settings2, Server, Cpu,
  Save, Loader2, Plus, Trash2, ChevronDown, ChevronUp,
  Clock, List, Sparkles, ShieldCheck, Shield, User, LogOut, Hash, Terminal, KeyRound, Gem, Star, Palette, CheckCircle2,
} from "lucide-react";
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
  const { isAuthenticated, username, isAdmin, token, logout } = useAuth();
  const queryClient = useQueryClient();
  const { themeId, theme } = useTheme();
  const [activeTab, setActiveTab] = useState<"bots" | "config" | "profile" | "accounts" | "tema">("bots");

  const { data: statusData, isLoading: isStatusLoading } = useGetBotStatus({
    query: { refetchInterval: 5000, enabled: isAuthenticated },
  });

  const { data: settingsData, isLoading: isSettingsLoading } = useGetBotSettings({
    query: { enabled: isAuthenticated },
  });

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

      {/* SAO Characters Showcase — clique para trocar tema */}
      <div className="w-full overflow-x-auto pb-1 -mx-1 px-1">
        <div className="flex gap-3 min-w-max">
          {THEME_ORDER.map((tid) => {
            const t = THEMES[tid];
            const isActive = themeId === tid;
            return (
              <button
                key={tid}
                onClick={() => setActiveTab("tema")}
                title={`Ver temas — ${t.name}`}
                className={cn(
                  "relative flex flex-col items-center rounded-xl overflow-hidden transition-all duration-300 cursor-pointer group",
                  "border backdrop-blur-md",
                  isActive
                    ? "scale-105 z-10"
                    : "opacity-60 hover:opacity-90 hover:scale-102"
                )}
                style={{
                  width: 110,
                  flexShrink: 0,
                  borderColor: isActive ? `hsl(${t.primary})` : `hsl(${t.primary} / 0.35)`,
                  background: `linear-gradient(to bottom, hsl(${t.background}), hsl(${t.secondary}))`,
                  boxShadow: isActive ? `0 0 24px ${t.glowColor}` : undefined,
                }}
              >
                {/* Active crown */}
                {isActive && (
                  <div className="absolute top-1.5 right-1.5 z-20">
                    <CheckCircle2 className="w-4 h-4" style={{ color: `hsl(${t.primary})` }} />
                  </div>
                )}
                {/* Top bracket decoration */}
                <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 rounded-tl-xl" style={{ borderColor: `hsl(${t.primary})` }} />
                <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 rounded-tr-xl" style={{ borderColor: `hsl(${t.primary})` }} />
                <img
                  src={`${import.meta.env.BASE_URL}images/${t.image}`}
                  alt={t.name}
                  className="w-full object-cover object-top"
                  style={{ height: 140, objectPosition: "top center" }}
                />
                {/* Name tag */}
                <div className="w-full px-2 py-1.5 text-center border-t border-white/10 bg-black/30">
                  <span className="font-title text-xs font-bold uppercase tracking-widest" style={{ color: `hsl(${t.primary})` }}>
                    {t.name}
                  </span>
                </div>
                {/* Bottom brackets */}
                <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 rounded-bl-xl" style={{ borderColor: `hsl(${t.primary})` }} />
                <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 rounded-br-xl" style={{ borderColor: `hsl(${t.primary})` }} />
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-muted-foreground mt-2 font-display uppercase tracking-widest">
          Clique em um personagem para escolher seu tema
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border/40 flex-wrap">
        {(["bots", "config", "profile", "tema", ...(isAdmin ? ["accounts"] : [])] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={cn(
              "px-4 py-2 text-sm font-display uppercase tracking-wider border-b-2 -mb-px transition-all duration-200 flex items-center gap-1.5",
              activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab === "tema" && <Palette className="w-3.5 h-3.5" />}
            {tab === "bots" ? "Bots" : tab === "config" ? "Configuração" : tab === "profile" ? "Minha Conta" : tab === "tema" ? "Tema" : "Contas"}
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

                {/* Auto Giro: command + interval */}
                {bot.id === "autoGiro" && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5" /> Comando a enviar
                      </label>
                      <div className="flex gap-2">
                        <Input value={localGiroCommand} onChange={(e) => setLocalGiroCommand(e.target.value)} className="font-mono text-sm h-8" placeholder="$wa" />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ giroCommand: localGiroCommand })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Ex: $wa, $w, $wg — o que será enviado no canal</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" /> Intervalo (ms)
                      </label>
                      <div className="flex gap-2">
                        <Input type="number" value={localGiroInterval} onChange={(e) => setLocalGiroInterval(e.target.value)} className="font-mono text-sm h-8" placeholder="40000" min={5000} />
                        <Button size="sm" className="h-8 px-3" onClick={() => save({ giroInterval: Number(localGiroInterval) })} disabled={isSaving}>
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Tempo entre cada giro em milissegundos</p>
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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleCreate = () => {
    setError(""); setSuccess("");
    if (!newUsername) { setError("Preencha o nome de usuário."); return; }
    createUser(
      { data: { username: newUsername, password: newPassword || undefined, isAdmin: newIsAdmin } },
      {
        onSuccess: () => {
          setSuccess(`Conta '${newUsername}' criada!`);
          setNewUsername(""); setNewPassword(""); setNewIsAdmin(false);
          refetch();
        },
        onError: (e: any) => setError(e?.response?.data?.error || "Erro ao criar conta."),
      }
    );
  };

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
          <div className="flex items-center gap-3">
            <Switch checked={newIsAdmin} onCheckedChange={setNewIsAdmin} />
            <label className="text-sm text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-accent" /> Permissão de Admin
            </label>
          </div>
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
              {(usersData?.users || []).map((u) => (
                <div key={u.username} className="flex items-center justify-between p-3 rounded-lg bg-background/40 border border-border/30">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-primary font-bold text-sm uppercase">
                      {u.username[0]}
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold flex items-center gap-2">
                        {u.username}
                        {u.username === currentUser && <span className="text-[10px] text-accent uppercase tracking-widest">(você)</span>}
                      </p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                        {u.isAdmin ? <><ShieldCheck className="w-3 h-3 text-accent" /> Admin</> : <><User className="w-3 h-3" /> Usuário</>}
                      </p>
                    </div>
                  </div>
                  {u.username !== "Ban" && u.username !== currentUser && (
                    <Button variant="outline" size="sm" className="h-7 text-destructive border-destructive/30 hover:bg-destructive/10"
                      onClick={() => deleteUser({ username: u.username }, { onSuccess: () => refetch() })} disabled={isDeleting}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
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

      {/* Active theme banner */}
      {(() => {
        const active = THEMES[themeId];
        return (
          <div
            className="relative rounded-2xl overflow-hidden border p-6 flex items-center gap-6"
            style={{
              borderColor: `hsl(${active.primary} / 0.5)`,
              background: `linear-gradient(135deg, hsl(${active.background}) 0%, hsl(${active.secondary}) 100%)`,
              boxShadow: `0 0 40px ${active.glowColor}`,
            }}
          >
            {/* Corner brackets */}
            <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 rounded-tl-2xl" style={{ borderColor: `hsl(${active.primary})` }} />
            <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 rounded-tr-2xl" style={{ borderColor: `hsl(${active.primary})` }} />
            <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 rounded-bl-2xl" style={{ borderColor: `hsl(${active.primary})` }} />
            <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 rounded-br-2xl" style={{ borderColor: `hsl(${active.primary})` }} />
            {/* Scanline */}
            <div className="absolute inset-0 opacity-5" style={{ backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 2px, hsl(${active.primary}) 2px, hsl(${active.primary}) 3px)` }} />
            {/* Character image */}
            <img
              src={`${import.meta.env.BASE_URL}images/${active.image}`}
              alt={active.name}
              className="w-28 h-36 object-cover object-top rounded-xl flex-shrink-0 border"
              style={{ borderColor: `hsl(${active.primary} / 0.5)`, boxShadow: `0 0 20px ${active.glowColor}` }}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-display uppercase tracking-[0.3em] text-muted-foreground">Tema Ativo</span>
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: `hsl(${active.primary})` }} />
              </div>
              <h3 className="font-title text-3xl font-bold uppercase tracking-widest" style={{ color: `hsl(${active.primary})`, textShadow: `0 0 20px ${active.glowColor}` }}>
                {active.name}
              </h3>
              <p className="text-sm font-display uppercase tracking-widest mt-1" style={{ color: `hsl(${active.accent})` }}>
                {active.title}
              </p>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed max-w-md">
                {active.description}
              </p>
              {/* Color swatches */}
              <div className="flex items-center gap-2 mt-4">
                <span className="text-[10px] font-display uppercase tracking-widest text-muted-foreground">Cores:</span>
                <div className="w-5 h-5 rounded-full border-2 border-white/20" style={{ background: `hsl(${active.primary})`, boxShadow: `0 0 8px ${active.glowColor}` }} />
                <div className="w-5 h-5 rounded-full border-2 border-white/20" style={{ background: `hsl(${active.accent})` }} />
                <div className="w-5 h-5 rounded-full border-2 border-white/20" style={{ background: `hsl(${active.background})` }} />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Theme grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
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
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="relative rounded-2xl overflow-hidden border text-left transition-all duration-300 group"
              style={{
                borderColor: isActive ? `hsl(${t.primary})` : (isHovered ? `hsl(${t.primary} / 0.6)` : `hsl(${t.primary} / 0.25)`),
                background: `linear-gradient(160deg, hsl(${t.background}) 0%, hsl(${t.secondary}) 100%)`,
                boxShadow: isActive ? `0 0 30px ${t.glowColor}, 0 0 60px ${t.glowColor.replace("0.35","0.15")}` : isHovered ? `0 0 20px ${t.glowColor.replace("0.35","0.2")}` : undefined,
              }}
            >
              {/* Active indicator */}
              {isActive && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute top-3 right-3 z-30 w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ background: `hsl(${t.primary})`, boxShadow: `0 0 12px ${t.glowColor}` }}
                >
                  <CheckCircle2 className="w-4 h-4 text-black" />
                </motion.div>
              )}

              {/* Top corner brackets */}
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 rounded-tl-2xl z-10" style={{ borderColor: `hsl(${t.primary})` }} />
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 rounded-tr-2xl z-10" style={{ borderColor: `hsl(${t.primary})` }} />

              {/* Character image — fills most of the card */}
              <div className="relative h-52 overflow-hidden">
                {/* Background glow */}
                <div className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(ellipse at 50% 100%, ${t.glowColor}, transparent 70%)` }} />
                <img
                  src={`${import.meta.env.BASE_URL}images/${t.image}`}
                  alt={t.name}
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  style={{ objectPosition: "top center" }}
                />
                {/* Gradient overlay bottom */}
                <div className="absolute bottom-0 left-0 right-0 h-20" style={{ background: `linear-gradient(to top, hsl(${t.secondary}), transparent)` }} />
              </div>

              {/* Info section */}
              <div className="px-4 pb-4 pt-2 relative z-10">
                <div className="flex items-end justify-between">
                  <div>
                    <h4 className="font-title text-xl font-bold uppercase tracking-widest" style={{ color: `hsl(${t.primary})`, textShadow: `0 0 12px ${t.glowColor}` }}>
                      {t.name}
                    </h4>
                    <p className="text-[11px] font-display uppercase tracking-widest mt-0.5" style={{ color: `hsl(${t.accent})` }}>
                      {t.title}
                    </p>
                  </div>
                  {/* Mini color dots */}
                  <div className="flex gap-1.5 mb-1">
                    <div className="w-3 h-3 rounded-full" style={{ background: `hsl(${t.primary})` }} />
                    <div className="w-3 h-3 rounded-full" style={{ background: `hsl(${t.accent})` }} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed line-clamp-2">
                  {t.description}
                </p>

                {/* Selecionar button */}
                <motion.div
                  className="mt-3 w-full py-2 rounded-lg text-xs font-display uppercase tracking-widest text-center font-bold transition-all duration-200"
                  style={{
                    background: isActive ? `hsl(${t.primary})` : `hsl(${t.primary} / 0.12)`,
                    color: isActive ? "hsl(0 0% 0%)" : `hsl(${t.primary})`,
                    border: `1px solid hsl(${t.primary} / ${isActive ? "1" : "0.4"})`,
                  }}
                >
                  {isActive ? "✓ Selecionado" : "Selecionar"}
                </motion.div>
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
