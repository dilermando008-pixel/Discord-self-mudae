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
    // partials necessários para receber messageReactionAdd mesmo quando
    // a mensagem/usuário não estão em cache (discord.js-selfbot-v13)
    this.client = new Client({
      checkUpdate: false,
      partials: ["MESSAGE", "CHANNEL", "REACTION", "USER"],
    } as any);
  }

  private delay(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  private getAllowedKakera(): string[] {
    return this.config.kakeraTypes.length > 0
      ? this.config.kakeraTypes
      : [...ALL_KAKERA_TYPES];
  }

  // Clica em botões de kakera na mensagem (Mudae moderno — usa components/buttons)
  private async clickKakeraButtons(msg: any): Promise<boolean> {
    const allowed = this.getAllowedKakera();
    const components: any[] = msg.components ?? [];
    if (components.length === 0) return false;

    let clicked = false;
    for (const row of components) {
      for (const button of (row.components ?? [])) {
        if (button.type !== "BUTTON" || button.disabled) continue;

        const emojiName: string = button.emoji?.name ?? "";
        if (!isKakeraEmoji(emojiName, allowed)) continue;

        const channelId = msg.channel?.id ?? msg.channelId;
        console.log(`[AutoReact] 🎯 Botão kakera "${emojiName}" detectado no canal ${channelId}! Clicando...`);
        try {
          await msg.clickButton(button.customId);
          console.log(`[AutoReact] ✅ Botão kakera "${emojiName}" clicado com sucesso!`);
          clicked = true;
        } catch (e: any) {
          const errMsg: string = e?.message ?? "";
          // "No responsed from Application" = botão já foi clicado por outro user (normal em competição)
          if (errMsg.includes("No responsed") || errMsg.includes("response")) {
            console.log(`[AutoReact] ⏱️ Botão "${emojiName}" não respondeu (possível que outro usuário clicou primeiro)`);
          } else {
            console.error(`[AutoReact] ❌ Erro ao clicar botão "${emojiName}": ${errMsg}`);
            // Fallback: react with emoji se click falhar por outro motivo
            const emojiId = button.emoji?.id ?? null;
            const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;
            try {
              await msg.react(emojiStr);
              console.log(`[AutoReact] ✅ Fallback reação "${emojiName}" enviada`);
              clicked = true;
            } catch (e2: any) {
              console.error(`[AutoReact] ❌ Fallback reação também falhou: ${e2?.message}`);
            }
          }
        }
        await this.delay(150 + Math.random() * 200);
      }
    }
    return clicked;
  }

  // Tenta reagir a kakeras via cache de reações (Mudae legacy — usa emoji reactions)
  private async reactToKakera(msg: any) {
    const allowed = this.getAllowedKakera();
    try {
      const cache: Map<any, any> = msg.reactions?.cache ?? new Map();
      if (cache.size === 0) return;

      let foundKakera = false;
      for (const [, reaction] of cache) {
        const emojiName = (reaction as any).emoji?.name ?? "";
        if (!isKakeraEmoji(emojiName, allowed)) continue;

        foundKakera = true;
        const emojiId = (reaction as any).emoji?.id ?? null;
        const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;

        try {
          await msg.react(emojiStr);
          console.log(`[AutoReact] ✅ Reagiu com kakera "${emojiName}" no canal ${msg.channel?.id}`);
        } catch (e: any) {
          console.error(`[AutoReact] ❌ Erro ao reagir com "${emojiName}": ${e?.message}`);
        }
        await this.delay(300 + Math.random() * 200);
      }

      if (foundKakera) {
        const allNames = [...cache.values()].map((r: any) => r.emoji?.name).filter(Boolean).join(", ");
        console.log(`[AutoReact] Msg ${msg.id} — sem kakera nas reações: [${allNames}]`);
      }
    } catch (e: any) {
      console.error("[AutoReact] Erro ao processar reações:", e?.message);
    }
  }

  // Envia pacotes de subscrição de canal (opcode 37 GUILD_SUBSCRIPTIONS_BULK) para que
  // o Discord comece a enviar MESSAGE_REACTION_ADD para os canais Mudae configurados.
  // User accounts só recebem reaction events de canais explicitamente "abertos" via gateway.
  private subscribeToMudaeChannels() {
    const allChannelIds = [
      ...this.config.reactChannelIds,
      ...this.config.claimChannelIds,
    ].filter(Boolean);

    if (allChannelIds.length === 0) return;

    // Agrupa canais por guild
    const guildChannelMap: Record<string, string[]> = {};
    for (const channelId of allChannelIds) {
      const channel = this.client.channels.cache.get(channelId) as any;
      const guildId = channel?.guild?.id ?? channel?.guildId;
      if (!guildId) {
        console.warn(`[AutoReact] Canal ${channelId} não encontrado no cache do cliente.`);
        continue;
      }
      if (!guildChannelMap[guildId]) guildChannelMap[guildId] = [];
      guildChannelMap[guildId].push(channelId);
    }

    if (Object.keys(guildChannelMap).length === 0) return;

    const subscriptions: Record<string, any> = {};
    for (const [guildId, channels] of Object.entries(guildChannelMap)) {
      const channelRanges: Record<string, number[][]> = {};
      for (const ch of channels) channelRanges[ch] = [[0, 99]];
      subscriptions[guildId] = {
        typing: true,
        threads: true,
        activities: true,
        member_updates: true,
        thread_member_lists: [],
        members: [],
        channels: channelRanges,
      };
    }

    try {
      (this.client.ws as any).broadcast({
        op: 37, // GUILD_SUBSCRIPTIONS_BULK
        d: { subscriptions },
      });
      const channelList = Object.values(guildChannelMap).flat().join(", ");
      console.log(`[AutoReact] ✅ Gateway subscreveu canais: [${channelList}]`);
    } catch (e: any) {
      console.error(`[AutoReact] Erro ao subscrever canais: ${e?.message}`);
    }
  }

  async start() {
    if (this.running) return;
    this.running = true;

    this.client.on("ready", () => {
      console.log(`[ClaimReact] Logado como ${this.client.user?.tag}`);
      console.log(`[ClaimReact] AutoClaim: ${this.config.enableAutoClaim} | canais: [${this.config.claimChannelIds.join(", ") || "nenhum"}]`);
      console.log(`[ClaimReact] AutoReact: ${this.config.enableAutoReact} | canais: [${this.config.reactChannelIds.join(", ") || "nenhum"}]`);
      console.log(`[ClaimReact] KakeraTypes: [${this.getAllowedKakera().join(", ")}]`);

      // Subscreve aos canais Mudae no gateway para receber MESSAGE_REACTION_ADD
      // Sem isso, Discord não envia eventos de reação para user accounts (lazy guild model)
      this.subscribeToMudaeChannels();
    });

    // ============================================================
    // MÉTODO 1: messageReactionAdd — quando Mudae adiciona kakera (legacy)
    // ============================================================
    this.client.on("messageReactionAdd", async (reaction, user) => {
      try {
        if (!this.config.enableAutoReact) return;

        // Resolve parciais
        let fullReaction = reaction as any;
        if (fullReaction.partial) {
          try { fullReaction = await fullReaction.fetch(); } catch { return; }
        }
        let fullUser = user as any;
        if (fullUser.partial) {
          try { fullUser = await fullUser.fetch(); } catch { return; }
        }

        if (fullUser.id !== MUDAE_ID) return;

        const channelId = fullReaction.message?.channelId ?? fullReaction.message?.channel?.id;
        if (!channelId || !this.config.reactChannelIds.includes(channelId)) return;

        let msg = fullReaction.message as any;
        if (msg.partial) {
          try { msg = await msg.fetch(); } catch { return; }
        }
        if (msg.author?.id !== MUDAE_ID) return;

        const emojiName = fullReaction.emoji?.name ?? "";
        const allowed = this.getAllowedKakera();

        if (!isKakeraEmoji(emojiName, allowed)) return;

        console.log(`[AutoReact] [ReactionAdd] Kakera "${emojiName}" detectada no canal ${channelId}`);
        await this.delay(200 + Math.random() * 500);

        const emojiId = fullReaction.emoji?.id ?? null;
        const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;

        try {
          await msg.react(emojiStr);
          console.log(`[AutoReact] [ReactionAdd] ✅ Reagiu com "${emojiName}"`);
        } catch (e: any) {
          console.error(`[AutoReact] [ReactionAdd] ❌ Erro: ${e?.message}`);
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

        // ---- AUTO REACT: coleta kakeras via botão ou reação ----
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

            const embedTitle = msg.embeds[0]?.author?.name ?? msg.embeds[0]?.title ?? "(sem título)";
            const hasComponents = (msg.components?.length ?? 0) > 0;

            if (hasComponents) {
              // MÉTODO PRINCIPAL: Mudae moderno usa botões (components)
              // Clica imediatamente — sem delay necessário
              console.log(`[AutoReact] 🔍 Embed Mudae detectado no canal ${channelId}: "${embedTitle}" — verificando botões...`);
              await this.clickKakeraButtons(msg);
            } else {
              // FALLBACK: Mudae legacy usa emoji reactions
              // Aguarda o Mudae adicionar as reações (4s para garantir)
              console.log(`[AutoReact] 🔍 Embed Mudae detectado no canal ${channelId}: "${embedTitle}" — aguardando reações...`);
              await this.delay(4000 + Math.random() * 1000);
              await this.reactToKakera(msg);
            }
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

        // Busca a mensagem atualizada via discord.js para ter as reações em cache
        let targetMsg: any = msg;
        try {
          targetMsg = await (msg.channel as any).messages.fetch(msg.id);
        } catch {}

        const reactionCache = targetMsg?.reactions?.cache;
        let claimed = false;

        // Procura emoji de claim (coração) nas reações do discord.js
        if (reactionCache && reactionCache.size > 0) {
          for (const [, reaction] of reactionCache) {
            const emojiName = (reaction as any).emoji?.name ?? "";
            if (!isClaimEmoji(emojiName)) continue;

            const emojiId = (reaction as any).emoji?.id ?? null;
            const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;

            try {
              await targetMsg.react(emojiStr);
              console.log(`[AutoClaim] ✅ Claim em "${characterName}" com ${emojiStr}`);
              claimed = true;
            } catch (e: any) {
              console.error(`[AutoClaim] ❌ Erro ao fazer claim: ${e?.message}`);
            }
            break;
          }
        }

        if (!claimed) {
          // Fallback: reage com ❤️ padrão via discord.js
          try {
            await targetMsg.react("❤️");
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
    this.client = new Client({
      checkUpdate: false,
      partials: ["MESSAGE", "CHANNEL", "REACTION", "USER"],
    } as any);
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
