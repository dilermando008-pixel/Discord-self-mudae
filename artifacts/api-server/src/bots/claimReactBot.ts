import { Client } from "discord.js-selfbot-v13";

const MUDAE_ID = "432610292342587392";

// Emojis de kakera do Mudae (todos os tipos)
const KAKERA_EMOJI_NAMES = [
  "kakera",
  "kakeraY",
  "kakeraO",
  "kakeraR",
  "kakeraW",
  "kakeraP",
  "kakeraB",
  "kakeraT",
  "kakeraG",
  "kakeraL",
];

// Emojis de claim (coração) do Mudae
const CLAIM_EMOJI_NAMES = ["💖", "❤️", "💗", "💓", "💕", "🤍"];

export interface ClaimReactConfig {
  token: string;
  claimChannelIds: string[];
  reactChannelIds: string[];
  wishlist: string;
  enableAutoClaim: boolean;
  enableAutoReact: boolean;
}

interface WishEntry {
  name: string;
  acceptSuperada: boolean;
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseWishlist(wishlist: string): WishEntry[] {
  return wishlist
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const acceptSuperada = s.startsWith("$");
      const name = normalizeStr(acceptSuperada ? s.slice(1).trim() : s);
      return { name, acceptSuperada };
    });
}

function matchesWishlist(
  characterName: string,
  entries: WishEntry[],
  isSuperada: boolean
): boolean {
  if (!characterName || !entries.length) return false;
  const normalized = normalizeStr(characterName);
  for (const entry of entries) {
    if (!entry.name) continue;
    // Compara nome exato ou parcial (suporte a aliases)
    if (normalized === entry.name || normalized.includes(entry.name) || entry.name.includes(normalized)) {
      if (isSuperada && !entry.acceptSuperada) continue;
      return true;
    }
  }
  return false;
}

function isKakeraEmoji(emojiName: string | null | undefined): boolean {
  if (!emojiName) return false;
  const lower = emojiName.toLowerCase();
  return KAKERA_EMOJI_NAMES.some((k) => lower === k.toLowerCase() || lower.includes("kakera"));
}

function isClaimEmoji(emojiName: string | null | undefined, emojiId?: string | null): boolean {
  if (!emojiName) return false;
  if (CLAIM_EMOJI_NAMES.includes(emojiName)) return true;
  // Mudae usa emoji customizado de coração
  if (emojiName.toLowerCase().includes("heart") || emojiName.toLowerCase().includes("coracao")) return true;
  return false;
}

function isSuperada(embed: any): boolean {
  // Personagem "superado" quando footer ou campos contêm "$"
  const footer = embed?.footer?.text ?? "";
  const description = embed?.description ?? "";
  const title = embed?.title ?? "";
  const authorName = embed?.author?.name ?? "";
  return (
    footer.includes("$") ||
    description.includes("$") ||
    title.includes("$") ||
    authorName.includes("$")
  );
}

function getCharacterName(embed: any): string {
  // Mudae coloca o nome do personagem em author.name ou title
  return embed?.author?.name ?? embed?.title ?? "";
}

export class ClaimReactBot {
  private client: Client;
  private config: ClaimReactConfig;
  private running = false;

  constructor(config: ClaimReactConfig) {
    this.config = config;
    this.client = new Client({ checkUpdate: false } as any);
  }

  private delay(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  async start() {
    if (this.running) return;
    this.running = true;

    this.client.on("ready", () => {
      console.log(`[ClaimReact] Logado como ${this.client.user?.tag}`);
    });

    // ============================================================
    // AUTO REACT - Reage a kakera em mensagens do Mudae
    // ============================================================
    this.client.on("messageReactionAdd", async (reaction, user) => {
      try {
        if (!this.config.enableAutoReact) return;
        if (user.id !== MUDAE_ID) return; // só quando Mudae adiciona reação
        if (!isKakeraEmoji(reaction.emoji.name)) return;

        const channelId = reaction.message.channel.id;
        const allChannels = [...this.config.reactChannelIds, ...this.config.claimChannelIds];
        if (!allChannels.includes(channelId)) return;

        // Não reagir em mensagem própria de autoclaim que não seja do Mudae
        const msg = reaction.message;
        if (msg.author?.id !== MUDAE_ID) return;

        // Pequeno delay para parecer humano
        await this.delay(300 + Math.random() * 700);

        try {
          const emojiId = reaction.emoji.id;
          const emojiStr = emojiId
            ? `${reaction.emoji.name}:${emojiId}`
            : (reaction.emoji.name ?? "");

          await (msg as any).react(emojiStr);
          console.log(`[AutoReact] Reagiu com kakera ${reaction.emoji.name} no canal ${channelId}`);
        } catch (e: any) {
          console.error(`[AutoReact] Erro ao reagir com kakera: ${e?.message}`);
        }
      } catch (e: any) {
        console.error("[AutoReact] Erro inesperado:", e?.message);
      }
    });

    // ============================================================
    // AUTO CLAIM - Monitora rolls e clica na reação ❤️ da wish list
    // ============================================================
    this.client.on("messageCreate", async (msg) => {
      try {
        if (msg.author.id !== MUDAE_ID) return;

        const channelId = msg.channel.id;

        // Auto React via messageCreate: verifica reações após delay
        if (this.config.enableAutoReact && this.config.reactChannelIds.includes(channelId)) {
          await this.delay(800 + Math.random() * 400);
          try {
            const fetched = await (msg.channel as any).messages.fetch(msg.id).catch(() => null);
            const reactions = fetched?.reactions?.cache ?? msg.reactions?.cache;
            if (reactions) {
              for (const [, reaction] of reactions) {
                if (isKakeraEmoji(reaction.emoji.name)) {
                  const emojiId = reaction.emoji.id;
                  const emojiStr = emojiId
                    ? `${reaction.emoji.name}:${emojiId}`
                    : (reaction.emoji.name ?? "");
                  await msg.react(emojiStr).catch(() => {});
                  await this.delay(200);
                }
              }
            }
          } catch (e: any) {
            console.error("[AutoReact] Erro ao buscar reações:", e?.message);
          }
        }

        // Auto Claim: só em canais configurados
        if (!this.config.enableAutoClaim) return;
        if (!this.config.claimChannelIds.includes(channelId)) return;

        const embed = msg.embeds?.[0];
        if (!embed) return;

        const characterName = getCharacterName(embed);
        if (!characterName) return;

        const wishEntries = parseWishlist(this.config.wishlist);
        if (!wishEntries.length) return;

        const superada = isSuperada(embed);
        const match = matchesWishlist(characterName, wishEntries, superada);

        if (!match) return;

        console.log(`[AutoClaim] Personagem detectado: "${characterName}" (superada: ${superada}) — tentando claim...`);

        // Aguarda Mudae adicionar as reações
        await this.delay(1200 + Math.random() * 800);

        // Busca a mensagem atualizada com as reações
        let targetMsg = msg;
        try {
          targetMsg = await (msg.channel as any).messages.fetch(msg.id);
        } catch {}

        const reactions = (targetMsg as any).reactions?.cache;
        if (!reactions || !reactions.size) {
          // Tenta reagir diretamente com ❤️
          await (targetMsg as any).react("❤️").catch((e: any) =>
            console.error("[AutoClaim] Erro ao reagir com ❤️:", e?.message)
          );
          return;
        }

        // Procura a reação de claim (coração) e reage
        let claimed = false;
        for (const [, reaction] of reactions) {
          if (isClaimEmoji(reaction.emoji.name, reaction.emoji.id)) {
            const emojiId = reaction.emoji.id;
            const emojiStr = emojiId
              ? `${reaction.emoji.name}:${emojiId}`
              : (reaction.emoji.name ?? "❤️");
            try {
              await (targetMsg as any).react(emojiStr);
              console.log(`[AutoClaim] Claim realizado em "${characterName}" com ${emojiStr}`);
              claimed = true;
            } catch (e: any) {
              console.error("[AutoClaim] Erro ao fazer claim:", e?.message);
            }
            break;
          }
        }

        if (!claimed) {
          // Fallback: tenta ❤️ padrão
          await (targetMsg as any).react("❤️").catch((e: any) =>
            console.error("[AutoClaim] Fallback ❤️ erro:", e?.message)
          );
        }
      } catch (e: any) {
        console.error("[ClaimReact] Erro no messageCreate:", e?.message);
      }
    });

    try {
      await this.client.login(this.config.token);
    } catch (e) {
      console.error("[ClaimReact] Erro ao fazer login:", e);
      this.running = false;
    }
  }

  async stop() {
    this.running = false;
    try {
      this.client.destroy();
    } catch {}
    this.client = new Client({ checkUpdate: false } as any);
    console.log("[ClaimReact] Bot parado");
  }

  updateConfig(config: Partial<ClaimReactConfig>) {
    this.config = { ...this.config, ...config };
    // Reaplica configuração ao bot ativo
    console.log("[ClaimReact] Configuração atualizada");
  }

  isRunning() {
    return this.running;
  }
}

const claimReactBots = new Map<string, ClaimReactBot>();

export function getClaimReactBot(username: string): ClaimReactBot | undefined {
  return claimReactBots.get(username);
}

export async function startClaimReactBot(username: string, config: ClaimReactConfig): Promise<void> {
  const existing = claimReactBots.get(username);
  if (existing) await existing.stop();
  const bot = new ClaimReactBot(config);
  claimReactBots.set(username, bot);
  await bot.start();
}

export async function stopClaimReactBot(username: string): Promise<void> {
  const bot = claimReactBots.get(username);
  if (bot) {
    await bot.stop();
    claimReactBots.delete(username);
  }
}

export async function updateClaimReactBotConfig(username: string, config: Partial<ClaimReactConfig>): Promise<void> {
  const bot = claimReactBots.get(username);
  if (bot) bot.updateConfig(config);
}
