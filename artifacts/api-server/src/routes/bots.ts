import { Router } from "express";
import { getSessionUser } from "./auth";
import { getDiscordToken } from "./config";
import { startKLBot, stopKLBot } from "../bots/klBot";
import { startClaimReactBot, stopClaimReactBot, updateClaimReactBotConfig, getClaimReactBot } from "../bots/claimReactBot";
import { startSoulBot, stopSoulBot, setSoulBotWishlistCallback } from "../bots/soulBot";
import { db, userBotSettingsTable, userBotStatusTable, usersTable, userConfigsTable, serverClaimBlocksTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { pushClaimNotification, getClaimNotifications, markAllRead, clearNotifications, getUnreadCount } from "../lib/claimNotifications";
import { pushActivity } from "../lib/activityLog";

const router = Router();
const startTime = Date.now();

// ── Endpoint interno (sem auth de usuário, usa chave secreta) ────────────────
const INTERNAL_SECRET = process.env["INTERNAL_SECRET"] ?? "mudae-internal-2026";

router.post("/bots/internal/toggle", async (req, res) => {
  if (req.headers["x-internal-secret"] !== INTERNAL_SECRET) {
    return res.status(403).json({ error: "Proibido" });
  }
  const { username, bot, enable } = req.body as { username: string; bot: string; enable: boolean };
  if (!username || !bot || typeof enable !== "boolean") {
    return res.status(400).json({ error: "Parâmetros inválidos" });
  }
  if (!validBots.includes(bot as BotName)) {
    return res.status(400).json({ error: `Bot '${bot}' inválido` });
  }
  await ensureUserRows(username);
  const status = await getDbStatus(username);
  status[bot as BotName] = enable;
  await saveDbStatus(username, status);
  if (enable) {
    await startBot(username, bot as BotName);
  } else {
    await stopBot(username, bot as BotName);
  }
  console.log(`[Internal] ${username}/${bot}: ${enable ? "ATIVADO" : "DESATIVADO"}`);
  return res.json({ ok: true, bot, enable });
});

// Cache channelId → guildId para log de atividade
const channelGuildCache = new Map<string, string>();

async function getGuildIdForChannel(token: string, channelId: string): Promise<string> {
  const cached = channelGuildCache.get(channelId);
  if (cached) return cached;
  try {
    const res = await fetch(`https://discord.com/api/v9/channels/${channelId}`, {
      headers: { Authorization: token, "User-Agent": "Mozilla/5.0" },
    });
    if (res.ok) {
      const data = await res.json() as any;
      const guildId: string = data.guild_id ?? "";
      if (guildId) channelGuildCache.set(channelId, guildId);
      return guildId;
    }
  } catch {}
  return "";
}

const discordUserCache = new Map<string, { id: string; username: string }>();

async function getDiscordUserInfo(token: string, owner: string): Promise<{ id: string; username: string }> {
  const cached = discordUserCache.get(owner);
  if (cached) return cached;
  try {
    const res = await fetch("https://discord.com/api/v9/users/@me", {
      headers: { Authorization: token, "User-Agent": "Mozilla/5.0" },
    });
    if (res.ok) {
      const data = await res.json() as any;
      const info = { id: data.id ?? "", username: data.username ?? "" };
      if (info.id) discordUserCache.set(owner, info);
      return info;
    }
  } catch {}
  return { id: "", username: "" };
}

async function sendGiroMessage(owner: string, token: string, channelId: string, command: string): Promise<boolean> {
  const ok = await sendDiscordMessage(token, channelId, command);
  if (ok) {
    const [guildId, discordUser] = await Promise.all([
      getGuildIdForChannel(token, channelId),
      getDiscordUserInfo(token, owner),
    ]);
    pushActivity({
      type: "giro",
      guildId,
      channelId,
      discordUsername: discordUser.username,
      discordUserId: discordUser.id,
      botOwner: owner,
      detail: command,
    });
  }
  return ok;
}

type BotName = "autoClaim" | "autoGiro" | "autoKL" | "autoReact" | "autoSphere" | "autoSoul";
const validBots: BotName[] = ["autoClaim", "autoGiro", "autoKL", "autoReact", "autoSphere", "autoSoul"];

interface BotChannels {
  autoClaim: string;
  autoGiro: string;
  autoKL: string;
  autoReact: string;
  autoSphere: string;
  autoSoul: string;
  autoSoulWish: string;
}

export interface GiroChannelConfig {
  channelId: string;
  command: string;
  interval: number;
}

function parseGiroChannelConfigs(raw: string): GiroChannelConfig[] {
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x: any) => x?.channelId && x?.command && x?.interval > 0);
  } catch { return []; }
}

interface BotSettings {
  giroInterval: number;
  giroCommand: string;
  giroChannelConfigs: GiroChannelConfig[];
  klInterval: number;
  klNumber: number;
  klDelayArlp: number;
  klDelayReenvio: number;
  wishlist: string;
  autoDk: boolean;
  kakeraTypes: string;
  autoSoulWishlist: string;
  soulKeysThreshold: number;
  soulKeysBlacklist: string;
  channels: BotChannels;
}

const userIntervals = new Map<string, Partial<Record<BotName, NodeJS.Timeout>>>();
const perChannelGiroIntervals = new Map<string, Map<string, NodeJS.Timeout>>();

function getUserIntervals(username: string): Partial<Record<BotName, NodeJS.Timeout>> {
  if (!userIntervals.has(username)) userIntervals.set(username, {});
  return userIntervals.get(username)!;
}

function stopPerChannelGiro(username: string) {
  const map = perChannelGiroIntervals.get(username);
  if (map) { map.forEach(t => clearInterval(t)); map.clear(); }
}

async function startPerChannelGiro(username: string, configs: GiroChannelConfig[]) {
  stopPerChannelGiro(username);
  if (!configs.length) return;
  const map = new Map<string, NodeJS.Timeout>();
  perChannelGiroIntervals.set(username, map);

  for (const cfg of configs) {
    const run = async () => {
      try {
        const token = await getDiscordToken(username);
        await sendGiroMessage(username, token, cfg.channelId, cfg.command);
      } catch (e: any) {
        console.error(`[Giro] Erro no canal ${cfg.channelId} de ${username}: ${e?.message}`);
      }
    };
    run();
    map.set(cfg.channelId, setInterval(() => { run(); }, cfg.interval));
    console.log(`[Giro] Canal ${cfg.channelId} → "${cfg.command}" a cada ${cfg.interval}ms`);
  }
  console.log(`[Giro] Multi-canal iniciado para ${username} (${configs.length} canais)`);
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function sendDiscordMessage(token: string, channelId: string, content: string): Promise<boolean> {
  if (!token || !channelId) return false;
  try {
    const res = await fetch(`https://discord.com/api/v9/channels/${channelId}/messages`, {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
      body: JSON.stringify({ content }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error(`[Discord] Erro no canal ${channelId}: ${res.status} ${err}`);
      return false;
    }
    console.log(`[Discord] Enviado para ${channelId}: ${content}`);
    return true;
  } catch (e) {
    console.error(`[Discord] Falha de rede: ${e}`);
    return false;
  }
}

function getChannels(raw: string): string[] {
  return [...new Set(raw.split(",").map((c) => c.trim()).filter(Boolean))];
}

async function getDbSettings(username: string): Promise<BotSettings> {
  const rows = await db.select().from(userBotSettingsTable).where(eq(userBotSettingsTable.username, username));
  const s = rows[0];
  if (!s) {
    return {
      giroInterval: 40000, giroCommand: "$wa", giroChannelConfigs: [], klInterval: 65000, klNumber: 12000,
      klDelayArlp: 1500, klDelayReenvio: 1500, wishlist: "", autoDk: true,
      kakeraTypes: "kakera,kakeraY,kakeraO,kakeraR,kakeraW,kakeraP,kakeraB,kakeraT,kakeraG,kakeraL",
      autoSoulWishlist: "",
      soulKeysThreshold: 5000,
      soulKeysBlacklist: "",
      channels: { autoClaim: "", autoGiro: "", autoKL: "", autoReact: "", autoSphere: "", autoSoul: "", autoSoulWish: "" },
    };
  }
  return {
    giroInterval: s.giroInterval,
    giroCommand: s.giroCommand,
    giroChannelConfigs: parseGiroChannelConfigs(s.giroChannelConfigs),
    klInterval: s.klInterval,
    klNumber: s.klNumber,
    klDelayArlp: s.klDelayArlp,
    klDelayReenvio: s.klDelayReenvio,
    wishlist: s.wishlist,
    autoDk: s.autoDk,
    kakeraTypes: s.kakeraTypes,
    autoSoulWishlist: s.autoSoulWishlist,
    soulKeysThreshold: s.soulKeysThreshold,
    soulKeysBlacklist: s.soulKeysBlacklist,
    channels: {
      autoClaim: s.channelAutoClaim,
      autoGiro: s.channelAutoGiro,
      autoKL: s.channelAutoKL,
      autoReact: s.channelAutoReact,
      autoSphere: s.channelAutoSphere,
      autoSoul: s.channelAutoSoul,
      autoSoulWish: s.channelAutoSoulWish,
    },
  };
}

async function getDbStatus(username: string): Promise<Record<BotName, boolean>> {
  const rows = await db.select().from(userBotStatusTable).where(eq(userBotStatusTable.username, username));
  const s = rows[0];
  if (!s) return { autoClaim: false, autoGiro: false, autoKL: false, autoReact: false, autoSphere: false, autoSoul: false };
  return { autoClaim: s.autoClaim, autoGiro: s.autoGiro, autoKL: s.autoKL, autoReact: s.autoReact, autoSphere: s.autoSphere, autoSoul: s.autoSoul };
}

async function saveDbStatus(username: string, status: Record<BotName, boolean>) {
  await db.update(userBotStatusTable).set({
    autoClaim: status.autoClaim,
    autoGiro: status.autoGiro,
    autoKL: status.autoKL,
    autoReact: status.autoReact,
    autoSphere: status.autoSphere,
    autoSoul: status.autoSoul,
  }).where(eq(userBotStatusTable.username, username));
}

async function ensureUserRows(username: string) {
  const cfg = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, username));
  if (!cfg.length) await db.insert(userConfigsTable).values({ username, userKey: "" });
  const settings = await db.select().from(userBotSettingsTable).where(eq(userBotSettingsTable.username, username));
  if (!settings.length) await db.insert(userBotSettingsTable).values({ username });
  const status = await db.select().from(userBotStatusTable).where(eq(userBotStatusTable.username, username));
  if (!status.length) await db.insert(userBotStatusTable).values({ username });
}

function stopBotInterval(username: string, botName: BotName) {
  const intervals = getUserIntervals(username);
  if (intervals[botName]) {
    clearInterval(intervals[botName]!);
    delete intervals[botName];
  }
  if (botName === "autoGiro") stopPerChannelGiro(username);
}

// Gerencia o ClaimReactBot combinado (autoClaim + autoReact compartilham o mesmo cliente Discord)
async function syncClaimReactBot(username: string) {
  const settings = await getDbSettings(username);
  const status = await getDbStatus(username);
  const token = await getDiscordToken(username);

  const enableAutoClaim = status.autoClaim;
  const enableAutoReact = status.autoReact;
  const enableAutoSphere = status.autoSphere;
  const enableAutoGiro = status.autoGiro;

  // Para o bot se nenhum dos bots relevantes estiver ativo
  if (!enableAutoClaim && !enableAutoReact && !enableAutoSphere && !enableAutoGiro) {
    await stopClaimReactBot(username);
    return;
  }

  if (!token) {
    console.warn(`[ClaimReact] Token não configurado para ${username}`);
    return;
  }

  const claimChannels = getChannels(settings.channels.autoClaim);
  const reactChannels = getChannels(settings.channels.autoGiro);
  const sphereChannels = getChannels(settings.channels.autoSphere);
  // Giro channels como fallback para garantir que o bot tenha ao menos um canal para ouvir !1/!2
  const giroChannels = getChannels(settings.channels.autoGiro);

  if (enableAutoClaim && !claimChannels.length) {
    console.warn(`[AutoClaim] Nenhum canal configurado para ${username}`);
  }
  if (enableAutoReact && !reactChannels.length) {
    console.warn(`[AutoReact] Nenhum canal configurado para ${username} (usa canais do AutoGiro)`);
  }
  if (enableAutoSphere && !sphereChannels.length) {
    console.warn(`[AutoSphere] Nenhum canal configurado para ${username}`);
  }

  const combinedChannels = [...new Set([...claimChannels, ...reactChannels, ...sphereChannels, ...giroChannels])];
  if (!combinedChannels.length) return;

  const kakeraTypes = (settings.kakeraTypes || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  // Passa callback de comandos admin apenas para a conta com isAdmin=true
  let onAdminCommand: ((cmd: "start" | "stop", targetUsername?: string) => Promise<{ text: string; activeBotNames: string[]; targetAvatarUrl?: string; targetPing?: number; targetName?: string }>) | undefined;
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (userRows[0]?.isAdmin) {
    onAdminCommand = async (cmd, targetUser) => {
      // Busca avatar do usuário-alvo via Discord API
      async function fetchTargetAvatar(uname: string): Promise<string> {
        try {
          const token = await getDiscordToken(uname);
          if (!token) return "";
          const res = await fetch("https://discord.com/api/v9/users/@me", {
            headers: { Authorization: token },
          });
          if (!res.ok) return "";
          const data = await res.json() as { id?: string; avatar?: string };
          if (!data.id || !data.avatar) return "";
          return `https://cdn.discordapp.com/avatars/${data.id}/${data.avatar}.png?size=256`;
        } catch { return ""; }
      }

      if (cmd === "start") {
        const targets = targetUser
          ? [targetUser]
          : (await db.select().from(usersTable)).map((u) => u.username);
        for (const uname of targets) {
          try {
            await ensureUserRows(uname);
            const st = await getDbStatus(uname);
            st.autoGiro = true;
            await saveDbStatus(uname, st);
            await startBot(uname, "autoGiro");
          } catch (e: any) {
            console.error(`[AdminController] Erro ao iniciar autoGiro para ${uname}: ${e?.message}`);
          }
        }
        const who = targetUser ? `\`${targetUser}\`` : "todas as contas";
        const targetAvatarUrl = targetUser ? await fetchTargetAvatar(targetUser) : "";
        const targetPing = targetUser ? (getClaimReactBot(targetUser)?.getPing() ?? -1) : -1;
        const targetName = targetUser ?? undefined;
        return { text: `✅ **Auto Giro iniciado** para ${who}!`, activeBotNames: ["Auto Giro"], targetAvatarUrl, targetPing, targetName };
      } else {
        const targets = targetUser
          ? [targetUser]
          : (await db.select().from(usersTable)).map((u) => u.username);
        for (const uname of targets) {
          try {
            const st = await getDbStatus(uname);
            st.autoGiro = false;
            await saveDbStatus(uname, st);
            await stopBot(uname, "autoGiro");
          } catch (e: any) {
            console.error(`[AdminController] Erro ao parar autoGiro para ${uname}: ${e?.message}`);
          }
        }
        const who = targetUser ? `\`${targetUser}\`` : "todas as contas";
        const targetAvatarUrl = targetUser ? await fetchTargetAvatar(targetUser) : "";
        const targetPing = targetUser ? (getClaimReactBot(targetUser)?.getPing() ?? -1) : -1;
        const targetName = targetUser ?? undefined;
        return { text: `🛑 **Auto Giro parado** para ${who}!`, activeBotNames: [], targetAvatarUrl, targetPing, targetName };
      }
    };
    console.log(`[AdminController] Comandos !c / !pr habilitados para admin "${username}"`);
  }

  // Gerencia o intervalo do Giro diretamente (sem reiniciar o ClaimReactBot)
  const onSelfCommand = async (cmd: "start" | "stop"): Promise<{ active: boolean }> => {
    try {
      const st = await getDbStatus(username);
      if (cmd === "start") {
        st.autoGiro = true;
        await saveDbStatus(username, st);
        const currentSettings = await getDbSettings(username);
        stopBotInterval(username, "autoGiro");
        if (currentSettings.giroChannelConfigs.length > 0) {
          await startPerChannelGiro(username, currentSettings.giroChannelConfigs);
        } else {
          const giroChans = getChannels(currentSettings.channels.autoGiro);
          if (giroChans.length) {
            const intervals = getUserIntervals(username);
            const giroToken = await getDiscordToken(username);
            const run = async () => {
              try {
                for (const ch of giroChans) {
                  await sendGiroMessage(username, giroToken, ch, currentSettings.giroCommand);
                  await delay(800);
                }
              } catch (e: any) {
                console.error(`[Giro] Erro no loop de ${username}: ${e?.message}`);
              }
            };
            run();
            intervals["autoGiro"] = setInterval(() => { run(); }, currentSettings.giroInterval);
          }
        }
        console.log(`[SelfCommand] Auto Giro LIGADO para ${username}`);
        return { active: true };
      } else {
        st.autoGiro = false;
        await saveDbStatus(username, st);
        stopBotInterval(username, "autoGiro");
        console.log(`[SelfCommand] Auto Giro DESLIGADO para ${username}`);
        return { active: false };
      }
    } catch (e: any) {
      console.error(`[SelfCommand] Erro para ${username}: ${e?.message}`);
      return { active: cmd === "start" };
    }
  };

  const onSetCommand = async (newCmd: string): Promise<{ oldCmd: string }> => {
    const currentSettings = await getDbSettings(username);
    const oldCmd = currentSettings.giroCommand;
    await db.update(userBotSettingsTable).set({ giroCommand: newCmd }).where(eq(userBotSettingsTable.username, username));
    console.log(`[SetCommand] giroCommand de ${username} → "${newCmd}"`);
    // Reinicia o intervalo do giro com o novo comando se ele estiver ativo
    const st = await getDbStatus(username);
    if (st.autoGiro) {
      const updatedSettings = await getDbSettings(username);
      const giroChans = getChannels(updatedSettings.channels.autoGiro);
      if (giroChans.length) {
        const intervals = getUserIntervals(username);
        stopBotInterval(username, "autoGiro");
        const giroToken = await getDiscordToken(username);
        const run = async () => {
          try {
            for (const ch of giroChans) {
              await sendGiroMessage(username, giroToken, ch, newCmd);
              await delay(800);
            }
          } catch (e: any) {
            console.error(`[Giro] Erro no loop de ${username}: ${e?.message}`);
          }
        };
        run();
        intervals["autoGiro"] = setInterval(() => { run(); }, updatedSettings.giroInterval);
        console.log(`[SetCommand] Intervalo do giro de ${username} reiniciado com "${newCmd}"`);
      }
    }
    return { oldCmd };
  };

  // Carrega servidores bloqueados pelo ADM
  const blockedRows = await db.select().from(serverClaimBlocksTable).then(rows => rows.filter(r => r.blocked));
  const blockedGuildIds = new Set(blockedRows.map(r => r.serverId));

  const onClaimSuccess = enableAutoClaim
    ? (info: { characterName: string; channelId: string; guildId: string; superada: boolean }) => {
        pushClaimNotification({ username, ...info });
        console.log(`[Notif] Claim registrado: ${username} → "${info.characterName}"`);
      }
    : undefined;

  await startClaimReactBot(username, {
    token,
    ownerUsername: username,
    claimChannelIds: claimChannels,
    reactChannelIds: reactChannels,
    sphereChannelIds: sphereChannels,
    wishlist: settings.wishlist,
    kakeraTypes,
    enableAutoClaim,
    enableAutoReact,
    enableAutoSphere,
    autoDk: settings.autoDk,
    blockedGuildIds,
    onClaimSuccess,
    onAdminCommand,
    onSelfCommand,
    onSetCommand,
  });

  console.log(`[ClaimReact] Iniciado para ${username} — AutoClaim: ${enableAutoClaim} | AutoReact: ${enableAutoReact} | AutoSphere: ${enableAutoSphere}`);
}

async function startBot(username: string, botName: BotName) {
  const settings = await getDbSettings(username);
  const intervals = getUserIntervals(username);
  stopBotInterval(username, botName);

  if (botName === "autoGiro") {
    if (settings.giroChannelConfigs.length > 0) {
      // Modo multi-canal: cada canal tem seu próprio comando e intervalo
      await startPerChannelGiro(username, settings.giroChannelConfigs);
    } else {
      // Modo global: todos os canais usam o mesmo comando e intervalo
      const channels = getChannels(settings.channels.autoGiro);
      if (!channels.length) { console.warn(`[Giro] Nenhum canal configurado para ${username}`); return; }
      const run = async () => {
        try {
          const token = await getDiscordToken(username);
          for (const ch of channels) { await sendGiroMessage(username, token, ch, settings.giroCommand); await delay(800); }
        } catch (e: any) {
          console.error(`[Giro] Erro no loop de ${username}: ${e?.message}`);
        }
      };
      run();
      intervals[botName] = setInterval(() => { run(); }, settings.giroInterval);
      console.log(`[Giro] Iniciado para ${username}`);
    }
    // Garante que o ClaimReactBot (listener de !1/!2) esteja rodando
    await syncClaimReactBot(username);
  }

  if (botName === "autoKL") {
    const channels = getChannels(settings.channels.autoKL);
    if (!channels.length) { console.warn(`[KL] Nenhum canal configurado para ${username}`); return; }
    const token = await getDiscordToken(username);
    if (!token) { console.warn(`[KL] Token não configurado para ${username}`); return; }
    await startKLBot(username, {
      token, channelIds: channels, klNumber: settings.klNumber,
      intervalo: settings.klInterval, delayArlp: settings.klDelayArlp, delayReenvio: settings.klDelayReenvio,
    });
    console.log(`[KL] Bot iniciado para ${username}`);
  }

  // autoClaim e autoReact são gerenciados juntos pelo ClaimReactBot
  // O $dk automático agora é gerenciado internamente pelo ClaimReactBot (autoDk config)
  if (botName === "autoClaim" || botName === "autoReact" || botName === "autoSphere") {
    await syncClaimReactBot(username);
  }

  if (botName === "autoSoul") {
    const token = await getDiscordToken(username);
    if (!token) { console.warn(`[AutoSoul] Token não configurado para ${username}`); return; }
    await startSoulBot(username, {
      token,
      wishChannelId: settings.channels.autoSoulWish,
      giroCommand: settings.giroCommand,
      soulWishlist: settings.autoSoulWishlist,
      soulKeysThreshold: settings.soulKeysThreshold,
      soulKeysBlacklist: settings.soulKeysBlacklist,
      currentWishlist: settings.wishlist,
      username,
    });
    console.log(`[AutoSoul] Bot iniciado para ${username}`);
  }
}

async function stopBot(username: string, botName: BotName) {
  stopBotInterval(username, botName);
  if (botName === "autoKL") await stopKLBot(username);
  if (botName === "autoClaim" || botName === "autoReact" || botName === "autoSphere" || botName === "autoGiro") {
    await syncClaimReactBot(username);
  }
  if (botName === "autoSoul") await stopSoulBot(username);
}

async function restoreActiveBots() {
  try {
    const allUsers = await db.select().from(usersTable);
    for (const user of allUsers) {
      const status = await getDbStatus(user.username);
      for (const botName of validBots) {
        if (status[botName]) {
          console.log(`[Startup] Restaurando bot ${botName} para ${user.username}...`);
          await startBot(user.username, botName);
        }
      }
    }
    console.log("[Startup] Bots restaurados com sucesso.");
  } catch (e) {
    console.error("[Startup] Erro ao restaurar bots:", e);
  }
}

restoreActiveBots();

// ── Loop de sincronização: verifica o banco a cada 30s e inicia/para bots ────
// Bots em cooldown por falha fatal (TOKEN_INVALID etc.) — chave: "username:botName"
const botFailureCooldown = new Map<string, number>();
const BOT_FAILURE_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutos

// Bots sendo iniciados no momento — evita starts concorrentes
const botsStarting = new Set<string>();

function isBotActuallyRunning(username: string, botName: BotName): boolean {
  const intervals = getUserIntervals(username);
  switch (botName) {
    case "autoGiro": {
      const perChanMap = perChannelGiroIntervals.get(username);
      return !!intervals.autoGiro || (perChanMap?.size ?? 0) > 0;
    }
    case "autoKL":
      return !!getKLBot(username);
    case "autoClaim":
    case "autoReact":
    case "autoSphere": {
      const bot = getClaimReactBot(username);
      return !!bot;
    }
    case "autoSoul":
      return !!intervals.autoSoul;
    default:
      return !!intervals[botName];
  }
}

async function syncBotStates(): Promise<void> {
  try {
    const allUsers = await db.select({ username: usersTable.username }).from(usersTable);
    for (const user of allUsers) {
      const status = await getDbStatus(user.username);
      for (const botName of validBots) {
        const key = `${user.username}:${botName}`;
        const shouldRun = status[botName];
        const isRunning = isBotActuallyRunning(user.username, botName);

        if (shouldRun && !isRunning) {
          // Verificar cooldown por falha
          const cooldownUntil = botFailureCooldown.get(key) ?? 0;
          if (Date.now() < cooldownUntil) continue;

          // Evitar start concorrente
          if (botsStarting.has(key)) continue;
          botsStarting.add(key);

          console.log(`[Sync] Iniciando ${botName} para ${user.username}`);
          startBot(user.username, botName)
            .catch((e: any) => {
              const msg: string = e?.message ?? "";
              console.error(`[Sync] Erro ao iniciar ${botName} para ${user.username}: ${msg}`);
              // Token inválido → desativa no DB e coloca cooldown longo
              if (msg.includes("TOKEN_INVALID") || msg.includes("invalid token") || msg.includes("401")) {
                console.warn(`[Sync] Token inválido para ${user.username}/${botName} — desativando automaticamente`);
                botFailureCooldown.set(key, Date.now() + BOT_FAILURE_COOLDOWN_MS);
                getDbStatus(user.username).then(st => {
                  st[botName] = false;
                  saveDbStatus(user.username, st).catch(() => {});
                }).catch(() => {});
              } else {
                // Outras falhas: cooldown curto (30s)
                botFailureCooldown.set(key, Date.now() + 30_000);
              }
            })
            .finally(() => { botsStarting.delete(key); });

        } else if (!shouldRun && isRunning) {
          await stopBot(user.username, botName).catch(() => {});
        } else if (shouldRun && isRunning) {
          // Limpa cooldown se o bot está rodando normalmente
          botFailureCooldown.delete(key);
        }
      }
    }
  } catch (e: any) {
    console.error(`[Sync] Erro no polling: ${e?.message}`);
  }
}

setInterval(() => { syncBotStates().catch(() => {}); }, 30_000);

// ── Controle global (para o Admin Controller Bot) ──────────────────────────

async function startAllBotsForAllUsers(): Promise<void> {
  const allUsers = await db.select().from(usersTable);
  for (const user of allUsers) {
    try {
      await ensureUserRows(user.username);
      const newStatus: Record<BotName, boolean> = {
        autoClaim: true, autoGiro: true, autoKL: true,
        autoReact: true, autoSphere: true, autoSoul: true,
      };
      await saveDbStatus(user.username, newStatus);
      for (const botName of validBots) {
        try { await startBot(user.username, botName); } catch (e: any) {
          console.error(`[AdminController] Erro ao iniciar ${botName} para ${user.username}: ${e?.message}`);
        }
      }
      console.log(`[AdminController] ✅ Todos os bots iniciados para ${user.username}`);
    } catch (e: any) {
      console.error(`[AdminController] Erro ao processar usuário ${user.username}: ${e?.message}`);
    }
  }
}

async function stopAllBotsForAllUsers(): Promise<void> {
  const allUsers = await db.select().from(usersTable);
  for (const user of allUsers) {
    try {
      const newStatus: Record<BotName, boolean> = {
        autoClaim: false, autoGiro: false, autoKL: false,
        autoReact: false, autoSphere: false, autoSoul: false,
      };
      await saveDbStatus(user.username, newStatus);
      for (const botName of validBots) {
        try { await stopBot(user.username, botName); } catch (e: any) {
          console.error(`[AdminController] Erro ao parar ${botName} para ${user.username}: ${e?.message}`);
        }
      }
      console.log(`[AdminController] 🛑 Todos os bots parados para ${user.username}`);
    } catch (e: any) {
      console.error(`[AdminController] Erro ao processar usuário ${user.username}: ${e?.message}`);
    }
  }
}

async function startAllBotsForUser(username: string): Promise<void> {
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!userRows.length) throw new Error(`Usuário "${username}" não encontrado`);
  await ensureUserRows(username);
  const newStatus: Record<BotName, boolean> = {
    autoClaim: true, autoGiro: true, autoKL: true,
    autoReact: true, autoSphere: true, autoSoul: true,
  };
  await saveDbStatus(username, newStatus);
  for (const botName of validBots) {
    try { await startBot(username, botName); } catch (e: any) {
      console.error(`[AdminController] Erro ao iniciar ${botName} para ${username}: ${e?.message}`);
    }
  }
  console.log(`[AdminController] ✅ Todos os bots iniciados para ${username}`);
}

async function stopAllBotsForUser(username: string): Promise<void> {
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!userRows.length) throw new Error(`Usuário "${username}" não encontrado`);
  const newStatus: Record<BotName, boolean> = {
    autoClaim: false, autoGiro: false, autoKL: false,
    autoReact: false, autoSphere: false, autoSoul: false,
  };
  await saveDbStatus(username, newStatus);
  for (const botName of validBots) {
    try { await stopBot(username, botName); } catch (e: any) {
      console.error(`[AdminController] Erro ao parar ${botName} para ${username}: ${e?.message}`);
    }
  }
  console.log(`[AdminController] 🛑 Todos os bots parados para ${username}`);
}

// ── Callback chamado pelo soulBot quando troca personagens na wishlist ──────
setSoulBotWishlistCallback(async (username, removedChar, addedChar) => {
  try {
    const rows = await db.select().from(userBotSettingsTable).where(eq(userBotSettingsTable.username, username));
    const s = rows[0];
    if (!s) return;

    const current = s.wishlist.split(",").map((c: string) => c.trim()).filter(Boolean);
    const updated = current.filter((c: string) => c.toLowerCase() !== removedChar.toLowerCase());
    if (addedChar) updated.push(addedChar);
    const newWishlist = updated.join(", ");

    // Remove o substituto usado do pool autoSoulWishlist
    const dbUpdate: Record<string, string> = { wishlist: newWishlist };
    if (addedChar) {
      const poolParts = s.autoSoulWishlist.split(",").map((c: string) => c.trim()).filter(Boolean);
      const newPool = poolParts.filter((c: string) => c.toLowerCase() !== addedChar.toLowerCase()).join(", ");
      dbUpdate.autoSoulWishlist = newPool;
    }

    await db.update(userBotSettingsTable)
      .set(dbUpdate)
      .where(eq(userBotSettingsTable.username, username));

    console.log(`[AutoSoul] Wishlist de ${username} atualizada: -"${removedChar}" ${addedChar ? `+"${addedChar}"` : ""}${addedChar ? ` | Pool: -"${addedChar}"` : ""}`);

    // Atualiza o ClaimReactBot com a nova wishlist
    const status = await getDbStatus(username);
    if (status.autoClaim || status.autoReact || status.autoSphere) {
      await updateClaimReactBotConfig(username, { wishlist: newWishlist });
    }
  } catch (e: any) {
    console.error(`[AutoSoul] Erro ao atualizar wishlist de ${username}: ${e?.message}`);
  }
});

router.get("/bots/status", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  await ensureUserRows(user.username);
  const status = await getDbStatus(user.username);
  const activeCount = Object.values(status).filter(Boolean).length;
  const uptime = (Date.now() - startTime) / 1000;
  return res.json({ status: { ...status }, uptime, activeCount });
});

router.post("/bots/:botName/toggle", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const { botName } = req.params as { botName: string };

  if (!validBots.includes(botName as BotName)) {
    return res.status(404).json({ error: `Bot '${botName}' não encontrado` });
  }

  await ensureUserRows(user.username);
  const bot = botName as BotName;
  const status = await getDbStatus(user.username);
  status[bot] = !status[bot];
  const active = status[bot];

  await saveDbStatus(user.username, status);

  if (active) {
    await startBot(user.username, bot);
  } else {
    await stopBot(user.username, bot);
  }

  console.log(`[Bot Manager] ${user.username}/${botName}: ${active ? "ATIVADO" : "DESATIVADO"}`);
  return res.json({ botName, active, message: `${botName} está agora ${active ? "ativo" : "inativo"}` });
});

router.get("/bots/settings", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  await ensureUserRows(user.username);
  return res.json(await getDbSettings(user.username));
});

router.put("/bots/settings", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  await ensureUserRows(user.username);
  const body = req.body as Partial<BotSettings>;
  const current = await getDbSettings(user.username);

  const update: Partial<typeof userBotSettingsTable.$inferInsert> = {};
  if (body.giroInterval !== undefined) update.giroInterval = body.giroInterval;
  if (body.giroCommand !== undefined) update.giroCommand = body.giroCommand;
  if (body.giroChannelConfigs !== undefined) update.giroChannelConfigs = JSON.stringify(body.giroChannelConfigs);
  if (body.klInterval !== undefined) update.klInterval = body.klInterval;
  if (body.klNumber !== undefined) update.klNumber = body.klNumber;
  if (body.klDelayArlp !== undefined) update.klDelayArlp = body.klDelayArlp;
  if (body.klDelayReenvio !== undefined) update.klDelayReenvio = body.klDelayReenvio;
  if (body.wishlist !== undefined) update.wishlist = body.wishlist;
  if (body.autoDk !== undefined) update.autoDk = body.autoDk;
  if (body.kakeraTypes !== undefined) update.kakeraTypes = body.kakeraTypes;
  if (body.autoSoulWishlist !== undefined) update.autoSoulWishlist = body.autoSoulWishlist;
  if (body.soulKeysThreshold !== undefined) update.soulKeysThreshold = Number(body.soulKeysThreshold);
  if (body.soulKeysBlacklist !== undefined) update.soulKeysBlacklist = body.soulKeysBlacklist;
  if (body.channels) {
    const ch = { ...current.channels, ...body.channels };
    update.channelAutoClaim = ch.autoClaim;
    update.channelAutoGiro = ch.autoGiro;
    update.channelAutoKL = ch.autoKL;
    update.channelAutoReact = ch.autoReact;
    update.channelAutoSphere = ch.autoSphere;
    update.channelAutoSoul = ch.autoSoul;
    update.channelAutoSoulWish = ch.autoSoulWish;
  }

  if (Object.keys(update).length) {
    await db.update(userBotSettingsTable).set(update).where(eq(userBotSettingsTable.username, user.username));
  }

  const status = await getDbStatus(user.username);
  const newSettings = await getDbSettings(user.username);

  // Reinicia o giro se estiver ativo e alguma config de giro mudou
  if (status.autoGiro && (body.giroChannelConfigs !== undefined || body.giroInterval !== undefined || body.giroCommand !== undefined || body.channels?.autoGiro !== undefined)) {
    stopBotInterval(user.username, "autoGiro");
    if (newSettings.giroChannelConfigs.length > 0) {
      await startPerChannelGiro(user.username, newSettings.giroChannelConfigs);
    } else {
      const giroChans = getChannels(newSettings.channels.autoGiro);
      if (giroChans.length) {
        const giroIntervals = getUserIntervals(user.username);
        const giroToken = await getDiscordToken(user.username);
        const run = async () => {
          try {
            for (const ch of giroChans) { await sendGiroMessage(user.username, giroToken, ch, newSettings.giroCommand); await delay(800); }
          } catch (e: any) { console.error(`[Giro] Erro no loop: ${e?.message}`); }
        };
        run();
        giroIntervals["autoGiro"] = setInterval(() => { run(); }, newSettings.giroInterval);
      }
    }
    console.log(`[Giro] Reiniciado para ${user.username} após mudança de configuração`);
  }

  // Atualiza o ClaimReactBot se estiver ativo
  if (status.autoClaim || status.autoReact || status.autoSphere) {
    await updateClaimReactBotConfig(user.username, {
      wishlist: newSettings.wishlist,
      kakeraTypes: newSettings.kakeraTypes.split(",").map((k) => k.trim()).filter(Boolean),
      claimChannelIds: getChannels(newSettings.channels.autoClaim),
      reactChannelIds: getChannels(newSettings.channels.autoGiro),
      sphereChannelIds: getChannels(newSettings.channels.autoSphere),
      autoDk: newSettings.autoDk,
    });
  }

  console.log(`[Bot Settings] ${user.username}: configurações salvas`);
  return res.json(await getDbSettings(user.username));
});

// ── Rotas de Notificações de Claim (Admin only) ─────────────────────────────

router.get("/admin/claim-notifications", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  return res.json({
    notifications: getClaimNotifications(),
    unreadCount: getUnreadCount(),
  });
});

router.post("/admin/claim-notifications/read", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  markAllRead();
  return res.json({ ok: true });
});

router.delete("/admin/claim-notifications", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  clearNotifications();
  return res.json({ ok: true });
});

// ── Rotas de Controle de Servidores (Admin only) ────────────────────────────

async function refreshBlockedServersForAllBots() {
  try {
    const blockedRows = await db.select().from(serverClaimBlocksTable).then(rows => rows.filter(r => r.blocked));
    const blockedGuildIds = new Set(blockedRows.map(r => r.serverId));
    const allUsers = await db.select().from(usersTable);
    for (const user of allUsers) {
      try {
        await updateClaimReactBotConfig(user.username, { blockedGuildIds });
      } catch {}
    }
    console.log(`[ServerBlocks] Servidores bloqueados atualizados: [${[...blockedGuildIds].join(", ") || "nenhum"}]`);
  } catch (e: any) {
    console.error("[ServerBlocks] Erro ao atualizar bots:", e?.message);
  }
}

router.get("/admin/server-claim-blocks", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  const rows = await db.select().from(serverClaimBlocksTable).orderBy(serverClaimBlocksTable.createdAt);
  return res.json(rows);
});

router.post("/admin/server-claim-blocks", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  const { serverId, label = "", blocked = true } = req.body as { serverId: string; label?: string; blocked?: boolean };
  if (!serverId || !/^\d{17,20}$/.test(serverId.trim())) {
    return res.status(400).json({ error: "ID de servidor inválido (deve conter 17-20 dígitos)" });
  }

  await db.insert(serverClaimBlocksTable)
    .values({ serverId: serverId.trim(), label: label.trim(), blocked })
    .onConflictDoUpdate({ target: serverClaimBlocksTable.serverId, set: { label: label.trim(), blocked } });

  await refreshBlockedServersForAllBots();
  const rows = await db.select().from(serverClaimBlocksTable).orderBy(serverClaimBlocksTable.createdAt);
  console.log(`[ServerBlocks] Servidor ${serverId} ${blocked ? "BLOQUEADO" : "DESBLOQUEADO"} pelo admin ${user.username}`);
  return res.json(rows);
});

router.patch("/admin/server-claim-blocks/:serverId", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  const { serverId } = req.params;
  const { blocked, label } = req.body as { blocked?: boolean; label?: string };

  const update: Partial<typeof serverClaimBlocksTable.$inferInsert> = {};
  if (blocked !== undefined) update.blocked = blocked;
  if (label !== undefined) update.label = label;

  await db.update(serverClaimBlocksTable).set(update).where(eq(serverClaimBlocksTable.serverId, serverId));
  await refreshBlockedServersForAllBots();
  const rows = await db.select().from(serverClaimBlocksTable).orderBy(serverClaimBlocksTable.createdAt);
  console.log(`[ServerBlocks] Servidor ${serverId} atualizado pelo admin ${user.username}: blocked=${blocked}`);
  return res.json(rows);
});

router.delete("/admin/server-claim-blocks/:serverId", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const userRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!userRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  const { serverId } = req.params;
  await db.delete(serverClaimBlocksTable).where(eq(serverClaimBlocksTable.serverId, serverId));
  await refreshBlockedServersForAllBots();
  const rows = await db.select().from(serverClaimBlocksTable).orderBy(serverClaimBlocksTable.createdAt);
  console.log(`[ServerBlocks] Servidor ${serverId} removido pelo admin ${user.username}`);
  return res.json(rows);
});

// ── Rotas de Gerenciamento de Usuários (Admin only) ─────────────────────────

router.patch("/admin/users/:username/is-admin", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const callerRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!callerRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });
  if (user.username !== "Ban") return res.status(403).json({ error: "Apenas a conta principal pode alterar permissões de admin" });

  const { username } = req.params;
  const { isAdmin } = req.body as { isAdmin: boolean };

  if (username === user.username) return res.status(400).json({ error: "Não é possível alterar sua própria permissão" });

  const targetRows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!targetRows[0]) return res.status(404).json({ error: "Usuário não encontrado" });

  await db.update(usersTable).set({ isAdmin }).where(eq(usersTable.username, username));
  console.log(`[Admin] ${user.username} ${isAdmin ? "concedeu" : "removeu"} permissão admin de ${username}`);
  const allUsers = await db.select().from(usersTable);
  return res.json({ users: allUsers.map(u => ({ username: u.username, isAdmin: u.isAdmin, enabled: u.enabled, createdAt: u.createdAt })) });
});

router.patch("/admin/users/:username/enabled", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const callerRows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  if (!callerRows[0]?.isAdmin) return res.status(403).json({ error: "Acesso negado" });

  const { username } = req.params;
  const { enabled } = req.body as { enabled: boolean };

  if (username === user.username) return res.status(400).json({ error: "Não é possível desativar sua própria conta" });

  const targetRows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!targetRows[0]) return res.status(404).json({ error: "Usuário não encontrado" });

  await db.update(usersTable).set({ enabled }).where(eq(usersTable.username, username));
  console.log(`[Admin] ${user.username} ${enabled ? "ativou" : "desativou"} a conta de ${username}`);
  const allUsers = await db.select().from(usersTable);
  return res.json({ users: allUsers.map(u => ({ username: u.username, isAdmin: u.isAdmin, enabled: u.enabled, createdAt: u.createdAt })) });
});

export default router;
