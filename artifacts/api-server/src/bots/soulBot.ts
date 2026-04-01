import { Client } from "discord.js-selfbot-v13";

export interface SoulBotConfig {
  token: string;
  soulChannelId: string;
  giroChannelIds: string[];
  giroCommand: string;
  soulWishlist: string;
  currentWishlist: string;
  username: string;
}

export type WishlistUpdateCallback = (
  username: string,
  removedChar: string,
  addedChar: string | null
) => Promise<void>;

const activeSoulBots = new Map<string, Client>();
let wishlistUpdateCallback: WishlistUpdateCallback | null = null;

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

function parseCharNameFrom5000(content: string, embeds: any[]): string | null {
  const PATTERNS = [
    /\*\*([^*]+)\*\*\s+has reached\s+5000/i,
    /\*\*([^*]+)\*\*\s+atingiu\s+5000/i,
    /\*\*([^*]+)\*\*\s+chegou a\s+5000/i,
    /\*\*([^*]+)\*\*\s+agora tem\s+5000/i,
    /\*\*([^*]+)\*\*.*5000\s*keys/i,
    /\*\*([^*]+)\*\*.*soul/i,
    /([^\n*]+)\s+has reached\s+5000/i,
    /([^\n*]+)\s+atingiu\s+5000/i,
  ];

  const fullText = [
    content,
    ...embeds.flatMap((e) => [e.title ?? "", e.description ?? "", e.footer?.text ?? ""]),
  ].join("\n");

  if (!fullText.includes("5000") && !fullText.toLowerCase().includes("soul")) return null;

  for (const pat of PATTERNS) {
    const match = fullText.match(pat);
    if (match?.[1]) return match[1].trim();
  }

  return null;
}

function pickReplacement(
  currentWishlist: string,
  soulWishlist: string
): string | null {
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

export async function startSoulBot(username: string, config: SoulBotConfig) {
  await stopSoulBot(username);

  if (!config.soulChannelId) {
    console.warn(`[AutoSoul] Canal de 5000 não configurado para ${username}`);
    return;
  }
  if (!config.giroChannelIds.length) {
    console.warn(`[AutoSoul] Nenhum canal de giro configurado para ${username} (Auto Soul usa canais do Giro)`);
    return;
  }

  const client = new Client({ checkUpdate: false });
  activeSoulBots.set(username, client);

  client.on("ready", () => {
    console.log(`[AutoSoul] Logado como ${client.user?.tag} — monitorando canal ${config.soulChannelId}`);
  });

  client.on("messageCreate", async (message) => {
    try {
      if (message.channel.id !== config.soulChannelId) return;
      if (!message.author.bot) return;

      const embedsRaw = message.embeds.map((e: any) => ({
        title: e.title ?? "",
        description: e.description ?? "",
        footer: { text: e.footer?.text ?? "" },
      }));

      const charName = parseCharNameFrom5000(message.content ?? "", embedsRaw);
      if (!charName) return;

      console.log(`[AutoSoul] 🔑 "${charName}" atingiu 5000 keys para ${username}!`);

      const giroChannel = config.giroChannelIds[0];

      const unwishCmd = getUnwishCommand(config.giroCommand);
      await delay(1500);
      await sendDiscordMessage(config.token, giroChannel, `${unwishCmd} ${charName}`);
      console.log(`[AutoSoul] 💔 Removido da wish: "${charName}" (cmd: ${unwishCmd})`);

      await delay(2000);

      const replacement = pickReplacement(config.currentWishlist, config.soulWishlist);
      if (!replacement) {
        console.warn(`[AutoSoul] Nenhum personagem substituto disponível para ${username}`);
        if (wishlistUpdateCallback) {
          await wishlistUpdateCallback(username, charName, null);
        }
        return;
      }

      const wishCmd = getWishCommand(config.giroCommand);
      await sendDiscordMessage(config.token, giroChannel, `${wishCmd} ${replacement}`);
      console.log(`[AutoSoul] 💖 Adicionado à wish: "${replacement}" (cmd: ${wishCmd})`);

      if (wishlistUpdateCallback) {
        await wishlistUpdateCallback(username, charName, replacement);
      }
    } catch (e: any) {
      console.error(`[AutoSoul] Erro no handler: ${e?.message}`);
    }
  });

  try {
    await client.login(config.token);
  } catch (e: any) {
    console.error(`[AutoSoul] Falha no login para ${username}: ${e?.message}`);
    activeSoulBots.delete(username);
  }
}

export async function stopSoulBot(username: string) {
  const client = activeSoulBots.get(username);
  if (client) {
    try { client.destroy(); } catch {}
    activeSoulBots.delete(username);
    console.log(`[AutoSoul] Parado para ${username}`);
  }
}

export function updateSoulBotConfig(username: string, patch: Partial<Pick<SoulBotConfig, "currentWishlist" | "soulWishlist" | "giroChannelIds" | "giroCommand">>) {
  console.log(`[AutoSoul] Config atualizada para ${username}`, patch);
}
