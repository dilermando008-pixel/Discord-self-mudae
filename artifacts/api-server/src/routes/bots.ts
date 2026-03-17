import { Router } from "express";
import { getSessionUser } from "./auth";
import { getDiscordToken } from "./config";
import { startKLBot, stopKLBot } from "../bots/klBot";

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

const userSettings = new Map<string, BotSettings>();
const userStatus = new Map<string, Record<BotName, boolean>>();
const userIntervals = new Map<string, Partial<Record<BotName, NodeJS.Timeout>>>();

function getDefaultSettings(): BotSettings {
  return {
    giroInterval: 40000,
    giroCommand: "$wa",
    klInterval: 65000,
    klNumber: 12000,
    klDelayArlp: 1500,
    klDelayReenvio: 1500,
    wishlist: "",
    autoDk: true,
    channels: { autoClaim: "", autoGiro: "", autoKL: "", autoReact: "" },
  };
}

function getDefaultStatus(): Record<BotName, boolean> {
  return { autoClaim: false, autoGiro: false, autoKL: false, autoReact: false };
}

function getUserSettings(username: string): BotSettings {
  if (!userSettings.has(username)) userSettings.set(username, getDefaultSettings());
  return userSettings.get(username)!;
}

function getUserStatus(username: string): Record<BotName, boolean> {
  if (!userStatus.has(username)) userStatus.set(username, getDefaultStatus());
  return userStatus.get(username)!;
}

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

function stopBotInterval(username: string, botName: BotName) {
  const intervals = getUserIntervals(username);
  if (intervals[botName]) {
    clearInterval(intervals[botName]!);
    delete intervals[botName];
  }
}

async function startBot(username: string, botName: BotName) {
  const settings = getUserSettings(username);
  const intervals = getUserIntervals(username);

  stopBotInterval(username, botName);

  if (botName === "autoGiro") {
    const channels = getChannels(settings.channels.autoGiro);
    if (!channels.length) {
      console.warn(`[Giro] Nenhum canal configurado para ${username}`);
      return;
    }
    const run = async () => {
      const token = getDiscordToken(username);
      for (const ch of channels) {
        await sendDiscordMessage(token, ch, settings.giroCommand);
        await delay(800);
      }
    };
    run();
    intervals[botName] = setInterval(run, settings.giroInterval);
    console.log(`[Giro] Iniciado para ${username} — ${settings.giroCommand} a cada ${settings.giroInterval}ms`);
  }

  if (botName === "autoKL") {
    const channels = getChannels(settings.channels.autoKL);
    if (!channels.length) {
      console.warn(`[KL] Nenhum canal configurado para ${username}`);
      return;
    }
    const token = getDiscordToken(username);
    if (!token) {
      console.warn(`[KL] Token não configurado para ${username}`);
      return;
    }
    await startKLBot(username, {
      token,
      channelIds: channels,
      klNumber: settings.klNumber,
      intervalo: settings.klInterval,
      delayArlp: settings.klDelayArlp,
      delayReenvio: settings.klDelayReenvio,
    });
    console.log(`[KL] Bot selfbot iniciado para ${username}`);
  }

  if (botName === "autoClaim") {
    const channels = getChannels(settings.channels.autoClaim);
    if (!channels.length) {
      console.warn(`[Claim] Nenhum canal configurado para ${username}`);
      return;
    }
    console.log(`[Claim] Monitorando para ${username} — WL: ${settings.wishlist || "(vazia)"}`);
  }

  if (botName === "autoReact") {
    const channels = getChannels(settings.channels.autoReact);
    if (!channels.length) {
      console.warn(`[Kakera Chaos] Nenhum canal configurado para ${username}`);
      return;
    }
    if (settings.autoDk) {
      const run = async () => {
        const token = getDiscordToken(username);
        for (const ch of channels) {
          await sendDiscordMessage(token, ch, "$dk");
          await delay(800);
        }
      };
      run();
      intervals[botName] = setInterval(run, 86400000);
      console.log(`[Kakera Chaos] Auto $dk ativado para ${username}`);
    }
    console.log(`[Kakera Chaos] Monitorando kakeras para ${username}`);
  }
}

async function stopBot(username: string, botName: BotName) {
  stopBotInterval(username, botName);
  if (botName === "autoKL") {
    await stopKLBot(username);
  }
}

router.get("/bots/status", (req, res) => {
  const user = getSessionUser(req);
  const username = user?.username || "guest";
  const status = getUserStatus(username);
  const activeCount = Object.values(status).filter(Boolean).length;
  const uptime = (Date.now() - startTime) / 1000;
  return res.json({ status: { ...status }, uptime, activeCount });
});

router.post("/bots/:botName/toggle", async (req, res) => {
  const user = getSessionUser(req);
  const username = user?.username || "guest";
  const { botName } = req.params as { botName: string };

  if (!validBots.includes(botName as BotName)) {
    return res.status(404).json({ error: `Bot '${botName}' não encontrado` });
  }

  const bot = botName as BotName;
  const status = getUserStatus(username);
  status[bot] = !status[bot];
  const active = status[bot];

  if (active) {
    await startBot(username, bot);
  } else {
    await stopBot(username, bot);
  }

  console.log(`[Bot Manager] ${username}/${botName}: ${active ? "ATIVADO" : "DESATIVADO"}`);

  return res.json({
    botName,
    active,
    message: `${botName} está agora ${active ? "ativo" : "inativo"}`,
  });
});

router.get("/bots/settings", (req, res) => {
  const user = getSessionUser(req);
  const username = user?.username || "guest";
  return res.json(getUserSettings(username));
});

router.put("/bots/settings", (req, res) => {
  const user = getSessionUser(req);
  const username = user?.username || "guest";
  const body = req.body as Partial<BotSettings>;
  const current = getUserSettings(username);

  if (body.giroInterval !== undefined) current.giroInterval = body.giroInterval;
  if (body.giroCommand !== undefined) current.giroCommand = body.giroCommand;
  if (body.klInterval !== undefined) current.klInterval = body.klInterval;
  if (body.klNumber !== undefined) current.klNumber = body.klNumber;
  if (body.klDelayArlp !== undefined) current.klDelayArlp = body.klDelayArlp;
  if (body.klDelayReenvio !== undefined) current.klDelayReenvio = body.klDelayReenvio;
  if (body.wishlist !== undefined) current.wishlist = body.wishlist;
  if (body.autoDk !== undefined) current.autoDk = body.autoDk;
  if (body.channels !== undefined) current.channels = { ...current.channels, ...body.channels };

  userSettings.set(username, current);
  console.log(`[Bot Settings] ${username}:`, current);
  return res.json(current);
});

export default router;
