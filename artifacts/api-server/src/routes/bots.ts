import { Router } from "express";
import { getSessionUser } from "./auth";
import { getDiscordToken } from "./config";
import { startKLBot, stopKLBot } from "../bots/klBot";
import { db, userBotSettingsTable, userBotStatusTable, usersTable, userConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();
const startTime = Date.now();

type BotName = "autoClaim" | "autoGiro" | "autoKL" | "autoReact";
const validBots: BotName[] = ["autoClaim", "autoGiro", "autoKL", "autoReact"];

interface BotChannels {
  autoClaim: string;
  autoGiro: string;
  autoKL: string;
  autoReact: string;
}

interface BotSettings {
  giroInterval: number;
  giroCommand: string;
  klInterval: number;
  klNumber: number;
  klDelayArlp: number;
  klDelayReenvio: number;
  wishlist: string;
  autoDk: boolean;
  channels: BotChannels;
}

const userIntervals = new Map<string, Partial<Record<BotName, NodeJS.Timeout>>>();

function getUserIntervals(username: string): Partial<Record<BotName, NodeJS.Timeout>> {
  if (!userIntervals.has(username)) userIntervals.set(username, {});
  return userIntervals.get(username)!;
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
  return raw.split(",").map((c) => c.trim()).filter(Boolean);
}

async function getDbSettings(username: string): Promise<BotSettings> {
  const rows = await db.select().from(userBotSettingsTable).where(eq(userBotSettingsTable.username, username));
  const s = rows[0];
  if (!s) {
    const defaults: BotSettings = {
      giroInterval: 40000, giroCommand: "$wa", klInterval: 65000, klNumber: 12000,
      klDelayArlp: 1500, klDelayReenvio: 1500, wishlist: "", autoDk: true,
      channels: { autoClaim: "", autoGiro: "", autoKL: "", autoReact: "" },
    };
    return defaults;
  }
  return {
    giroInterval: s.giroInterval,
    giroCommand: s.giroCommand,
    klInterval: s.klInterval,
    klNumber: s.klNumber,
    klDelayArlp: s.klDelayArlp,
    klDelayReenvio: s.klDelayReenvio,
    wishlist: s.wishlist,
    autoDk: s.autoDk,
    channels: {
      autoClaim: s.channelAutoClaim,
      autoGiro: s.channelAutoGiro,
      autoKL: s.channelAutoKL,
      autoReact: s.channelAutoReact,
    },
  };
}

async function getDbStatus(username: string): Promise<Record<BotName, boolean>> {
  const rows = await db.select().from(userBotStatusTable).where(eq(userBotStatusTable.username, username));
  const s = rows[0];
  if (!s) return { autoClaim: false, autoGiro: false, autoKL: false, autoReact: false };
  return { autoClaim: s.autoClaim, autoGiro: s.autoGiro, autoKL: s.autoKL, autoReact: s.autoReact };
}

async function saveDbStatus(username: string, status: Record<BotName, boolean>) {
  await db.update(userBotStatusTable).set({
    autoClaim: status.autoClaim,
    autoGiro: status.autoGiro,
    autoKL: status.autoKL,
    autoReact: status.autoReact,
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
}

async function startBot(username: string, botName: BotName) {
  const settings = await getDbSettings(username);
  const intervals = getUserIntervals(username);
  stopBotInterval(username, botName);

  if (botName === "autoGiro") {
    const channels = getChannels(settings.channels.autoGiro);
    if (!channels.length) { console.warn(`[Giro] Nenhum canal configurado para ${username}`); return; }
    const run = async () => {
      const token = await getDiscordToken(username);
      for (const ch of channels) { await sendDiscordMessage(token, ch, settings.giroCommand); await delay(800); }
    };
    run();
    intervals[botName] = setInterval(run, settings.giroInterval);
    console.log(`[Giro] Iniciado para ${username}`);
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

  if (botName === "autoClaim") {
    const channels = getChannels(settings.channels.autoClaim);
    if (!channels.length) { console.warn(`[Claim] Nenhum canal configurado para ${username}`); return; }
    console.log(`[Claim] Monitorando para ${username} — WL: ${settings.wishlist || "(vazia)"}`);
  }

  if (botName === "autoReact") {
    const channels = getChannels(settings.channels.autoReact);
    if (!channels.length) { console.warn(`[Kakera Chaos] Nenhum canal configurado para ${username}`); return; }
    if (settings.autoDk) {
      const run = async () => {
        const token = await getDiscordToken(username);
        for (const ch of channels) { await sendDiscordMessage(token, ch, "$dk"); await delay(800); }
      };
      run();
      intervals[botName] = setInterval(run, 86400000);
      console.log(`[Kakera Chaos] Auto $dk ativado para ${username}`);
    }
  }
}

async function stopBot(username: string, botName: BotName) {
  stopBotInterval(username, botName);
  if (botName === "autoKL") await stopKLBot(username);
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
  if (body.klInterval !== undefined) update.klInterval = body.klInterval;
  if (body.klNumber !== undefined) update.klNumber = body.klNumber;
  if (body.klDelayArlp !== undefined) update.klDelayArlp = body.klDelayArlp;
  if (body.klDelayReenvio !== undefined) update.klDelayReenvio = body.klDelayReenvio;
  if (body.wishlist !== undefined) update.wishlist = body.wishlist;
  if (body.autoDk !== undefined) update.autoDk = body.autoDk;
  if (body.channels) {
    const ch = { ...current.channels, ...body.channels };
    update.channelAutoClaim = ch.autoClaim;
    update.channelAutoGiro = ch.autoGiro;
    update.channelAutoKL = ch.autoKL;
    update.channelAutoReact = ch.autoReact;
  }

  if (Object.keys(update).length) {
    await db.update(userBotSettingsTable).set(update).where(eq(userBotSettingsTable.username, user.username));
  }

  console.log(`[Bot Settings] ${user.username}: configurações salvas`);
  return res.json(await getDbSettings(user.username));
});

export default router;
