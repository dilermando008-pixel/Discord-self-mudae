import { Client } from "discord.js-selfbot-v13";

const MUDAE_ID = "432610292342587392";

// Todos os tipos de kakera do Mudae
export const ALL_KAKERA_TYPES = [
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
] as const;

export type KakeraType = typeof ALL_KAKERA_TYPES[number];

// Emojis de claim (coração) do Mudae
const CLAIM_EMOJI_NAMES = ["💖", "❤️", "💗", "💓", "💕", "🤍"];

export interface ClaimReactConfig {
  token: string;
  claimChannelIds: string[];
  reactChannelIds: string[];
  wishlist: string;
  kakeraTypes: string[]; // quais kakeras pegar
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
    if (
      normalized === entry.name ||
      normalized.includes(entry.name) ||
      entry.name.includes(normalized)
    ) {
      if (isSuperada && !entry.acceptSuperada) continue;
      return true;
    }
  }
  return false;
}

function isKakeraEmoji(emojiName: string | null | undefined, allowed: string[]): boolean {
  if (!emojiName) return false;
  const lower = emojiName.toLowerCase();
  // Verifica se o nome do emoji está na lista de kakeras permitidos
  return allowed.some((k) => lower === k.toLowerCase());
}

function isClaimEmoji(emojiName: string | null | undefined): boolean {
  if (!emojiName) return false;
  if (CLAIM_EMOJI_NAMES.includes(emojiName)) return true;
  const lower = emojiName.toLowerCase();
  return lower.includes("heart") || lower.includes("coracao");
}

function isSuperada(embed: any): boolean {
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
  return embed?.author?.name ?? embed?.title ?? "";
}

export class ClaimReactBot {
  private client: Client;
  private config: ClaimReactConfig;
  private running = false;
  // Controla mensagens já processadas para evitar dupla reação
  private processedMessages = new Set<string>();

  constructor(config: ClaimReactConfig) {
    this.config = config;
    this.client = new Client({ checkUpdate: false } as any);
  }

  private delay(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  private getAllowedKakera(): string[] {
    return this.config.kakeraTypes.length > 0
      ? this.config.kakeraTypes
      : [...ALL_KAKERA_TYPES];
  }

  // Busca as reações de uma mensagem via REST API (mais confiável para selfbots)
  private async fetchReactionsViaRest(channelId: string, messageId: string): Promise<Array<{ emoji: { name: string; id: string | null } }>> {
    try {
      const token = (this.client as any).token ?? "";
      const res = await fetch(`https://discord.com/api/v9/channels/${channelId}/messages/${messageId}`, {
        headers: {
          Authorization: token,
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });
      if (!res.ok) return [];
      const data = await res.json() as any;
      return data.reactions ?? [];
    } catch {
      return [];
    }
  }

  // Tenta reagir a todas as kakeras encontradas na mensagem
  private async reactToKakera(msg: any) {
    const allowed = this.getAllowedKakera();
    try {
      const channelId = msg.channel.id;
      const msgId = msg.id;

      // Busca reações via REST API (mais confiável que cache do discord.js)
      const reactions = await this.fetchReactionsViaRest(channelId, msgId);

      if (!reactions.length) {
        // Silencioso — mensagem sem reações é normal (não é um roll com kakera)
        return;
      }

      let foundKakera = false;
      for (const reaction of reactions) {
        const emojiName = reaction.emoji?.name ?? "";
        if (isKakeraEmoji(emojiName, allowed)) {
          foundKakera = true;
          const emojiId = reaction.emoji?.id;
          const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;

          // Reage à mensagem via cliente selfbot
          try {
            // Tenta pelo objeto de mensagem
            let targetMsg = msg;
            try {
              targetMsg = await (msg.channel as any).messages.fetch(msgId);
            } catch {}

            await targetMsg.react(emojiStr);
            console.log(`[AutoReact] ✅ Reagiu com kakera "${emojiName}" no canal ${channelId}`);
            await this.delay(300 + Math.random() * 200);
          } catch (e: any) {
            // Fallback: reage via REST
            try {
              const token = (this.client as any).token ?? "";
              const encoded = emojiId ? `${emojiName}:${emojiId}` : encodeURIComponent(emojiName);
              await fetch(`https://discord.com/api/v9/channels/${channelId}/messages/${msgId}/reactions/${encoded}/@me`, {
                method: "PUT",
                headers: {
                  Authorization: token,
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                },
              });
              console.log(`[AutoReact] ✅ Reagiu (REST) com kakera "${emojiName}"`);
              await this.delay(300);
            } catch (e2: any) {
              console.error(`[AutoReact] ❌ Erro ao reagir com "${emojiName}": ${e2?.message}`);
            }
          }
        }
      }

      if (!foundKakera) {
        console.log(`[AutoReact] Msg ${msgId} tem reações mas nenhuma kakera dos tipos selecionados`);
      }
    } catch (e: any) {
      console.error("[AutoReact] Erro ao processar kakera:", e?.message);
    }
  }

  async start() {
    if (this.running) return;
    this.running = true;

    this.client.on("ready", () => {
      console.log(`[ClaimReact] Logado como ${this.client.user?.tag}`);
    });

    // ============================================================
    // MÉTODO 1: messageReactionAdd — quando Mudae adiciona kakera
    // ============================================================
    this.client.on("messageReactionAdd", async (reaction, user) => {
      try {
        if (!this.config.enableAutoReact) return;
        if (user.id !== MUDAE_ID) return;

        const channelId = reaction.message.channel.id;
        if (!this.config.reactChannelIds.includes(channelId)) return;

        const msg = reaction.message;
        if (msg.author?.id !== MUDAE_ID) return;

        const emojiName = reaction.emoji.name ?? "";
        const allowed = this.getAllowedKakera();

        if (!isKakeraEmoji(emojiName, allowed)) return;

        await this.delay(200 + Math.random() * 500);

        const emojiId = reaction.emoji.id;
        const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;

        try {
          await (msg as any).react(emojiStr);
          console.log(`[AutoReact] [ReactionAdd] Reagiu com "${emojiName}" no canal ${channelId}`);
        } catch (e: any) {
          console.error(`[AutoReact] [ReactionAdd] Erro: ${e?.message}`);
        }
      } catch (e: any) {
        console.error("[AutoReact] Erro em messageReactionAdd:", e?.message);
      }
    });

    // ============================================================
    // MÉTODO 2: messageCreate — detecta mensagens do Mudae e reage
    // ============================================================
    this.client.on("messageCreate", async (msg) => {
      try {
        if (msg.author.id !== MUDAE_ID) return;
        const channelId = msg.channel.id;
        const isReactChannel = this.config.reactChannelIds.includes(channelId);
        const isClaimChannel = this.config.claimChannelIds.includes(channelId);

        if (!isReactChannel && !isClaimChannel) return;

        // ---- AUTO REACT: espera e coleta kakeras ----
        // Só processa mensagens que têm embeds (rolls de personagens com kakera)
        if (this.config.enableAutoReact && isReactChannel && msg.embeds?.length > 0) {
          const msgId = msg.id;
          // Evita processar a mesma mensagem duas vezes
          if (!this.processedMessages.has(msgId)) {
            this.processedMessages.add(msgId);
            // Limpa set se ficar grande
            if (this.processedMessages.size > 500) {
              const arr = [...this.processedMessages];
              arr.slice(0, 200).forEach((id) => this.processedMessages.delete(id));
            }

            // Aguarda Mudae adicionar as reações (3s para garantir)
            await this.delay(3000 + Math.random() * 1000);
            await this.reactToKakera(msg);
          }
        }

        // ---- AUTO CLAIM: verifica wishlist e reivindica ----
        if (!this.config.enableAutoClaim || !isClaimChannel) return;

        const embed = msg.embeds?.[0];
        if (!embed) return;

        const characterName = getCharacterName(embed);
        if (!characterName) return;

        const wishEntries = parseWishlist(this.config.wishlist);
        if (!wishEntries.length) return;

        const superada = isSuperada(embed);
        const match = matchesWishlist(characterName, wishEntries, superada);

        if (!match) return;

        console.log(
          `[AutoClaim] Detectado: "${characterName}" (superada: ${superada}) — tentando claim...`
        );

        // Aguarda Mudae adicionar as reações (❤️)
        await this.delay(1500 + Math.random() * 800);

        let targetMsg = msg;
        try {
          targetMsg = await (msg.channel as any).messages.fetch(msg.id);
        } catch {}

        // Busca reações via REST para maior confiabilidade
        const restReactions = await this.fetchReactionsViaRest(channelId, msg.id);
        let claimed = false;

        // Procura emoji de claim (coração) nas reações
        const claimReaction = restReactions.find((r) => isClaimEmoji(r.emoji?.name));

        if (claimReaction) {
          const emojiId = claimReaction.emoji?.id;
          const emojiName = claimReaction.emoji?.name ?? "❤️";
          const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;

          try {
            await (targetMsg as any).react(emojiStr);
            console.log(`[AutoClaim] ✅ Claim em "${characterName}" com ${emojiStr}`);
            claimed = true;
          } catch {
            // Fallback REST
            try {
              const token = (this.client as any).token ?? "";
              const encoded = emojiId ? `${emojiName}:${emojiId}` : encodeURIComponent(emojiName);
              await fetch(`https://discord.com/api/v9/channels/${channelId}/messages/${msg.id}/reactions/${encoded}/@me`, {
                method: "PUT",
                headers: {
                  Authorization: token,
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                },
              });
              console.log(`[AutoClaim] ✅ Claim (REST) em "${characterName}"`);
              claimed = true;
            } catch (e2: any) {
              console.error("[AutoClaim] ❌ Erro ao fazer claim:", e2?.message);
            }
          }
        }

        if (!claimed) {
          // Fallback: tenta reagir com ❤️ padrão via REST
          try {
            const token = (this.client as any).token ?? "";
            await fetch(`https://discord.com/api/v9/channels/${channelId}/messages/${msg.id}/reactions/%E2%9D%A4%EF%B8%8F/@me`, {
              method: "PUT",
              headers: {
                Authorization: token,
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              },
            });
            console.log(`[AutoClaim] ✅ Claim (❤️ fallback) em "${characterName}"`);
          } catch (e: any) {
            console.error("[AutoClaim] ❌ Fallback ❤️ erro:", e?.message);
          }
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
    this.processedMessages.clear();
    try {
      this.client.destroy();
    } catch {}
    this.client = new Client({ checkUpdate: false } as any);
    console.log("[ClaimReact] Bot parado");
  }

  updateConfig(config: Partial<ClaimReactConfig>) {
    this.config = { ...this.config, ...config };
    console.log("[ClaimReact] Configuração atualizada — kakeraTypes:", this.config.kakeraTypes);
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

export async function updateClaimReactBotConfig(
  username: string,
  config: Partial<ClaimReactConfig>
): Promise<void> {
  const bot = claimReactBots.get(username);
  if (bot) bot.updateConfig(config);
}
