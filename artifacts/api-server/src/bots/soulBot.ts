import { Client } from "discord.js-selfbot-v13";

export interface SoulBotConfig {
  token: string;
  wishChannelId: string;
  giroCommand: string;
  soulWishlist: string;
  currentWishlist: string;
  soulKeysThreshold: number;
  username: string;
}

export type WishlistUpdateCallback = (
  username: string,
  removedChar: string,
  addedChar: string | null
) => Promise<void>;

interface ParsedChar {
  name: string;
  soulkeys: number;
}

const activeSoulBots = new Map<string, { client: Client; timer: NodeJS.Timeout | null }>();
let wishlistUpdateCallback: WishlistUpdateCallback | null = null;

const SOUL_CHECK_INTERVAL = 2 * 60 * 60 * 1000; // 2 horas
const SOUL_CHECK_COMMAND = "$wly!=";
const MUDAE_RESPONSE_WAIT_MS = 10000;

export function setSoulBotWishlistCallback(cb: WishlistUpdateCallback) {
  wishlistUpdateCallback = cb;
}

function delay(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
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
      console.error(`[AutoSoul] Erro ao enviar para ${channelId}: ${res.status} ${err}`);
      return false;
    }
    console.log(`[AutoSoul] Enviado para ${channelId}: ${content}`);
    return true;
  } catch (e) {
    console.error(`[AutoSoul] Falha de rede: ${e}`);
    return false;
  }
}

function getWishCommand(_giroCommand: string): string {
  return "$fwl";
}

function getUnwishCommand(_giroCommand: string): string {
  return "$wr";
}

function parseSoulkeysNumber(raw: string): number {
  // "44.763" → 44763, "5.000" → 5000 (separador de milhar PT-BR)
  return parseInt(raw.replace(/\./g, ""), 10);
}

function parseWlyResponse(rawText: string): ParsedChar[] {
  const results: ParsedChar[] = [];
  const lines = rawText.split("\n");

  for (const line of lines) {
    const skMatch = line.match(/\(Soulkeys:\s*([\d.]+)\)/);
    if (!skMatch) continue;

    const soulkeys = parseSoulkeysNumber(skMatch[1]);
    if (isNaN(soulkeys)) continue;

    // Nome é tudo antes do primeiro emoji ✅ ⭐ 🔐
    const nameMatch = line.match(/^([^✅⭐🔐\u2605\u2714\uD83D]+?)\s*[✅⭐🔐]/);
    const name = nameMatch ? nameMatch[1].trim() : null;
    if (!name) continue;

    results.push({ name, soulkeys });
  }

  return results;
}

function pickReplacement(currentWishlist: string, soulWishlist: string): string | null {
  const current = currentWishlist
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  const pool = soulWishlist
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  for (const candidate of pool) {
    if (!current.includes(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return null;
}

async function collectMudaeResponse(client: Client, channelId: string): Promise<string> {
  return new Promise((resolve) => {
    const collected: string[] = [];

    const handler = (message: any) => {
      if (message.channel.id !== channelId) return;
      if (!message.author.bot) return;

      const content = message.content ?? "";
      const embedTexts = message.embeds
        .map((e: any) =>
          [e.title, e.description, ...(e.fields ?? []).map((f: any) => f.value)]
            .filter(Boolean)
            .join("\n")
        )
        .join("\n");

      const full = [content, embedTexts].filter(Boolean).join("\n");
      if (full.includes("Soulkeys")) {
        collected.push(full);
      }
    };

    client.on("messageCreate", handler);

    setTimeout(() => {
      client.off("messageCreate", handler);
      resolve(collected.join("\n"));
    }, MUDAE_RESPONSE_WAIT_MS);
  });
}

async function runSoulCheck(client: Client, config: SoulBotConfig) {
  if (!config.wishChannelId) return;

  console.log(`[AutoSoul] 🔍 Verificando wishlist de ${config.username} com ${SOUL_CHECK_COMMAND}...`);

  const responsePromise = collectMudaeResponse(client, config.wishChannelId);
  await sendDiscordMessage(config.token, config.wishChannelId, SOUL_CHECK_COMMAND);

  const rawResponse = await responsePromise;

  if (!rawResponse) {
    console.log(`[AutoSoul] Nenhuma resposta de soulkeys recebida para ${config.username}`);
    return;
  }

  const threshold = config.soulKeysThreshold ?? 5000;
  const chars = parseWlyResponse(rawResponse);
  const overThreshold = chars.filter((c) => c.soulkeys >= threshold);

  if (overThreshold.length === 0) {
    console.log(`[AutoSoul] ✅ Nenhum personagem com ${threshold.toLocaleString()}+ soulkeys para ${config.username}`);
    return;
  }

  console.log(`[AutoSoul] ⚠️ ${overThreshold.length} personagem(ns) acima de ${threshold.toLocaleString()} soulkeys para ${config.username}: ${overThreshold.map((c) => `"${c.name}" (${c.soulkeys.toLocaleString()})`).join(", ")}`);

  const unwishCmd = getUnwishCommand(config.giroCommand);
  const wishCmd = getWishCommand(config.giroCommand);

  // Remove todos de uma vez: $wr char1 char2 char3 ...
  const batchRemove = `${unwishCmd} ${overThreshold.map((c) => c.name).join(" ")}`;
  await delay(1000);
  await sendDiscordMessage(config.token, config.wishChannelId, batchRemove);
  console.log(`[AutoSoul] 💔 Removidos (lote): ${overThreshold.map((c) => `"${c.name}"`).join(", ")}`);

  await delay(2000);

  // Adiciona substitutos individualmente ($fwl suporta 1 por vez)
  let currentWishlist = config.currentWishlist;
  // Remove os personagens excluídos da wishlist local antes de buscar substitutos
  for (const char of overThreshold) {
    const wlParts = currentWishlist.split(",").map((c) => c.trim()).filter(Boolean);
    currentWishlist = wlParts.filter((c) => c.toLowerCase() !== char.name.toLowerCase()).join(", ");
  }

  for (const char of overThreshold) {
    const replacement = pickReplacement(currentWishlist, config.soulWishlist);
    if (!replacement) {
      console.warn(`[AutoSoul] Sem substitutos disponíveis para "${char.name}" (${config.username})`);
      if (wishlistUpdateCallback) {
        await wishlistUpdateCallback(config.username, char.name, null);
      }
      continue;
    }

    await sendDiscordMessage(config.token, config.wishChannelId, `${wishCmd} ${replacement}`);
    console.log(`[AutoSoul] 💖 Adicionado: "${replacement}" no lugar de "${char.name}"`);

    if (wishlistUpdateCallback) {
      await wishlistUpdateCallback(config.username, char.name, replacement);
    }

    // Inclui o substituto na wishlist local para evitar duplicatas no mesmo ciclo
    const wlParts = currentWishlist.split(",").map((c) => c.trim()).filter(Boolean);
    wlParts.push(replacement);
    currentWishlist = wlParts.join(", ");

    await delay(1200);
  }
}

export async function startSoulBot(username: string, config: SoulBotConfig) {
  await stopSoulBot(username);

  if (!config.wishChannelId) {
    console.warn(`[AutoSoul] Canal de wish não configurado para ${username}`);
    return;
  }

  const client = new Client({ checkUpdate: false });

  client.on("ready", () => {
    console.log(`[AutoSoul] Logado como ${client.user?.tag} — verificação a cada 2h para ${username}`);

    // Primeira verificação após 30 segundos (tempo para o cliente estabilizar)
    const firstCheck = setTimeout(() => {
      runSoulCheck(client, config).catch((e) =>
        console.error(`[AutoSoul] Erro na verificação: ${e?.message}`)
      );
    }, 30_000);

    // Verificações a cada 2 horas
    const interval = setInterval(() => {
      runSoulCheck(client, config).catch((e) =>
        console.error(`[AutoSoul] Erro na verificação: ${e?.message}`)
      );
    }, SOUL_CHECK_INTERVAL);

    activeSoulBots.set(username, { client, timer: interval });

    // Limpa o firstCheck quando o intervalo já existe
    (client as any)._soulFirstCheck = firstCheck;
  });

  activeSoulBots.set(username, { client, timer: null });

  try {
    await client.login(config.token);
  } catch (e: any) {
    console.error(`[AutoSoul] Falha no login para ${username}: ${e?.message}`);
    activeSoulBots.delete(username);
  }
}

export async function stopSoulBot(username: string) {
  const entry = activeSoulBots.get(username);
  if (entry) {
    if (entry.timer) clearInterval(entry.timer);
    if ((entry.client as any)._soulFirstCheck) clearTimeout((entry.client as any)._soulFirstCheck);
    try { entry.client.destroy(); } catch {}
    activeSoulBots.delete(username);
    console.log(`[AutoSoul] Parado para ${username}`);
  }
}

export function updateSoulBotConfig(_username: string, _patch: Partial<Pick<SoulBotConfig, "currentWishlist" | "soulWishlist" | "wishChannelId" | "giroCommand">>) {
  // Config é lida do DB a cada ciclo via callback — sem estado interno a atualizar
}
