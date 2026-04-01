import { Client } from "discord.js-selfbot-v13";

export interface SoulBotConfig {
  token: string;
  wishChannelId: string;
  giroCommand: string;
  soulWishlist: string;
  currentWishlist: string;
  soulKeysThreshold: number;
  soulKeysBlacklist: string;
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

  // Mudae pode separar por newline OU por " | " em uma única linha
  const entries = rawText.split(/\n|\s\|\s/);

  for (const entry of entries) {
    const line = entry.trim();
    if (!line) continue;

    // Soulkeys pode estar em negrito: (Soulkeys: **44.763**) ou (Soulkeys: 44.763)
    const skMatch = line.match(/\(soulkeys:\s*\*{0,2}([\d.,]+)\*{0,2}\)/i);
    if (!skMatch) continue;

    // Remove separadores de milhar (PT-BR usa "." e EN usa ",")
    const rawNum = skMatch[1].replace(/[.,]/g, "");
    const soulkeys = parseInt(rawNum, 10);
    if (isNaN(soulkeys)) continue;

    // Nome pode estar em negrito: **Nome** ou sem negrito
    // Pega tudo antes do primeiro emoji ✅/⭐ ou do "(Soulkeys"
    const nameMatch = line.match(/^\*{0,2}(.+?)\*{0,2}\s+(?:[\u2700-\u27BF\u2600-\u26FF]|[\uD800-\uDBFF][\uDC00-\uDFFF])/);
    let name: string | null = null;
    if (nameMatch) {
      name = nameMatch[1].trim();
    } else {
      // Fallback: tudo antes de " ✅" ou de "(Soulkeys"
      const fallback = line.match(/^\*{0,2}(.+?)\*{0,2}\s*(?:\(soulkeys|\+100%|✅)/i);
      if (fallback) name = fallback[1].trim();
    }
    if (!name) continue;

    // Remove asteriscos residuais
    name = name.replace(/\*+/g, "").trim();
    if (!name) continue;

    console.log(`[AutoSoul][parse] "${name}" → ${soulkeys.toLocaleString()} soulkeys`);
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

      const authorTag = `${message.author?.username ?? "?"}#${message.author?.discriminator ?? "?"} (bot=${message.author?.bot})`;
      const content = message.content ?? "";
      const embedTexts = (message.embeds ?? [])
        .map((e: any) =>
          [e.title, e.description, ...(e.fields ?? []).map((f: any) => `${f.name}\n${f.value}`)]
            .filter(Boolean)
            .join("\n")
        )
        .join("\n");

      const full = [content, embedTexts].filter(Boolean).join("\n");
      console.log(`[AutoSoul][debug] Mensagem no canal ${channelId} de ${authorTag}: ${full.slice(0, 120).replace(/\n/g, " | ")}`);

      // Aceita mensagens de bots ou do próprio usuário que reporta soulkeys
      const lower = full.toLowerCase();
      if (lower.includes("soulkey")) {
        console.log(`[AutoSoul][debug] ✅ Contém "soulkey" — capturado`);
        collected.push(full);
      }
    };

    client.on("messageCreate", handler);

    setTimeout(() => {
      client.off("messageCreate", handler);
      const result = collected.join("\n");
      console.log(`[AutoSoul][debug] Coleta encerrada. Total capturado: ${result.length} chars, ${collected.length} mensagem(ns)`);
      resolve(result);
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
    console.log(`[AutoSoul] ⚠️ Nenhuma resposta de soulkeys recebida para ${config.username} (verifique o canal configurado)`);
    return;
  }

  console.log(`[AutoSoul][debug] Raw response (primeiros 300 chars): ${rawResponse.slice(0, 300).replace(/\n/g, " | ")}`);

  const threshold = config.soulKeysThreshold ?? 5000;
  const blacklist = (config.soulKeysBlacklist ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);

  const chars = parseWlyResponse(rawResponse);
  console.log(`[AutoSoul][debug] Personagens parseados: ${chars.length} — threshold: ${threshold.toLocaleString()} — blacklist: [${blacklist.join(", ")}]`);

  const overThreshold = chars.filter(
    (c) => c.soulkeys >= threshold && !blacklist.includes(c.name.toLowerCase())
  );

  const skipped = chars.filter(
    (c) => c.soulkeys >= threshold && blacklist.includes(c.name.toLowerCase())
  );
  if (skipped.length > 0) {
    console.log(`[AutoSoul] 🛡️ Protegidos (blacklist): ${skipped.map((c) => `"${c.name}"`).join(", ")}`);
  }

  if (overThreshold.length === 0) {
    console.log(`[AutoSoul] ✅ Nenhum personagem acima de ${threshold.toLocaleString()} soulkeys para ${config.username}`);
    return;
  }

  console.log(`[AutoSoul] ⚠️ ${overThreshold.length} personagem(ns) acima de ${threshold.toLocaleString()} soulkeys para ${config.username}: ${overThreshold.map((c) => `"${c.name}" (${c.soulkeys.toLocaleString()})`).join(", ")}`);

  const unwishCmd = getUnwishCommand(config.giroCommand);
  const wishCmd = getWishCommand(config.giroCommand);

  // Remove todos de uma vez: $wr char1 $char2 $char3 ... (Mudae usa $ como separador)
  const namesSeparated = overThreshold.map((c, i) => (i === 0 ? c.name : `$${c.name}`)).join(" ");
  const batchRemove = `${unwishCmd} ${namesSeparated}`;
  await delay(1000);
  await sendDiscordMessage(config.token, config.wishChannelId, batchRemove);
  console.log(`[AutoSoul] 💔 Removidos (lote): ${overThreshold.map((c) => `"${c.name}"`).join(", ")}`);

  // Aguarda 1s e confirma com Y
  await delay(1000);
  await sendDiscordMessage(config.token, config.wishChannelId, "Y");
  console.log(`[AutoSoul] ✅ Confirmação "Y" enviada`);

  await delay(2000);

  // Prepara wishlist local sem os personagens removidos
  let currentWishlist = config.currentWishlist;
  for (const char of overThreshold) {
    const wlParts = currentWishlist.split(",").map((c) => c.trim()).filter(Boolean);
    currentWishlist = wlParts.filter((c) => c.toLowerCase() !== char.name.toLowerCase()).join(", ");
  }

  // Pool de substitutos local (para não reusar no mesmo ciclo)
  let localSoulPool = config.soulWishlist;

  // Coleta todos os substitutos disponíveis antes de enviar qualquer comando
  const pairs: Array<{ removed: string; added: string | null }> = [];
  for (const char of overThreshold) {
    const replacement = pickReplacement(currentWishlist, localSoulPool);
    pairs.push({ removed: char.name, added: replacement });

    if (replacement) {
      // Marca como usado no pool local
      const poolParts = localSoulPool.split(",").map((c) => c.trim()).filter(Boolean);
      localSoulPool = poolParts.filter((c) => c.toLowerCase() !== replacement.toLowerCase()).join(", ");
      // Adiciona à wishlist local
      const wlParts = currentWishlist.split(",").map((c) => c.trim()).filter(Boolean);
      wlParts.push(replacement);
      currentWishlist = wlParts.join(", ");
    } else {
      console.warn(`[AutoSoul] Sem substitutos disponíveis para "${char.name}" (${config.username})`);
    }
  }

  const toAdd = pairs.filter((p) => p.added !== null).map((p) => p.added!);

  // Envia $fwl em lote: $fwl char1 $char2 $char3 ...
  if (toAdd.length > 0) {
    const batchFwl = `${wishCmd} ${toAdd.map((c, i) => (i === 0 ? c : `$${c}`)).join(" ")}`;
    await sendDiscordMessage(config.token, config.wishChannelId, batchFwl);
    console.log(`[AutoSoul] 💖 Adicionados (lote): ${toAdd.map((c) => `"${c}"`).join(", ")}`);

    // Aguarda 1s e confirma com Y
    await delay(1000);
    await sendDiscordMessage(config.token, config.wishChannelId, "Y");
    console.log(`[AutoSoul] ✅ Confirmação "Y" enviada para $fwl`);
  }

  // Atualiza DB para cada par (main wishlist + remove substituto do pool)
  for (const { removed, added } of pairs) {
    if (wishlistUpdateCallback) {
      await wishlistUpdateCallback(config.username, removed, added);
    }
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
