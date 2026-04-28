import { Client } from "discord.js-selfbot-v13";
import { pushActivity } from "../lib/activityLog";

const MUDAE_ID = "432610292342587392";

// Todos os tipos de kakera do Mudae (ordem de valor crescente)
export const ALL_KAKERA_TYPES = [
  "kakeraP",  // Roxo — 100 (grátis, não consome poder)
  "kakeraB",  // Azul — 101–150
  "kakeraT",  // Turquesa — 171–220
  "kakeraG",  // Verde — 251–300
  "kakeraY",  // Amarelo — 401–500
  "kakeraO",  // Laranja — 701–800
  "kakeraR",  // Vermelho — 1401–1601
  "kakeraW",  // Arco-íris — 3001–3100
  "kakeraL",  // Luz — ~594 (se fragmenta em vários)
  "kakera",   // Escuro — vira outro kakera aleatório
  "kakeraC",  // Chaos — recompensa aleatória
] as const;

export type KakeraType = typeof ALL_KAKERA_TYPES[number];

// Emojis de claim (coração) do Mudae
const CLAIM_EMOJI_NAMES = ["💖", "❤️", "💗", "💓", "💕", "🤍"];

export interface ClaimReactConfig {
  token: string;
  ownerUsername: string;
  claimChannelIds: string[];
  reactChannelIds: string[];
  sphereChannelIds: string[];
  wishlist: string;
  kakeraTypes: string[]; // quais kakeras pegar
  enableAutoClaim: boolean;
  enableAutoReact: boolean;
  enableAutoSphere: boolean;
  autoDk: boolean; // envia $dk diariamente e ao detectar falta de poder
  blockedGuildIds?: Set<string>; // IDs de servidores onde o Auto Claim está desabilitado
  onClaimSuccess?: (info: { characterName: string; channelId: string; guildId: string; superada: boolean }) => void;
  onAdminCommand?: (cmd: "start" | "stop", targetUsername?: string) => Promise<{ text: string; activeBotNames: string[]; targetAvatarUrl?: string }>;
  onSelfCommand?: (cmd: "start" | "stop") => Promise<{ active: boolean }>;
  onSetCommand?: (newCmd: string) => Promise<{ oldCmd: string }>;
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
  // Suporta múltiplos formatos:
  // 1. Vírgulas:      "Nami, $Mai Sakurajima, $2B"
  // 2. Espaço + $:   "Nami $Mai Sakurajima $2B"
  // 3. Misto:        "Nami $Mai Sakurajima, $2B"
  // Em todos os casos, $ indica início de nova entrada E aceita superada.
  const entries: WishEntry[] = [];
  const commaParts = wishlist.split(",");

  for (const commaPart of commaParts) {
    const trimmed = commaPart.trim();
    if (!trimmed) continue;

    const startsWithDollar = trimmed.startsWith("$");
    const dollarParts = trimmed.split("$");

    for (let i = 0; i < dollarParts.length; i++) {
      const part = dollarParts[i].trim();
      if (!part) continue;
      const acceptSuperada = i > 0 || startsWithDollar;
      const name = normalizeStr(part);
      if (name) entries.push({ name, acceptSuperada });
    }
  }

  return entries;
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
    if (normalized === entry.name) {
      if (isSuperada && !entry.acceptSuperada) continue;
      return true;
    }
  }
  return false;
}

// Nomes exatos dos kakeras não-Chaos (usados para detectar Chaos por exclusão)
// kakeraD / kakeraD2 = variantes da Escura (Dark) — NÃO são Chaos
const KNOWN_NON_CHAOS_KAKERA = [
  "kakerap", "kakerab", "kakerat", "kakerag", "kakeray",
  "kakerao", "kakerar", "kakeraw", "kakeral", "kakera",
  "kakerad", "kakerad2", "kakerad3",
];

function isKakeraEmoji(emojiName: string | null | undefined, allowed: string[]): boolean {
  if (!emojiName) return false;
  const lower = emojiName.toLowerCase();

  // Match direto pelo nome exato
  if (allowed.some((k) => lower === k.toLowerCase())) return true;

  // Fallback para Chaos: se kakeraC está permitido e o emoji começa com "kakera"
  // mas não é nenhum dos tipos conhecidos, trata como kakeraC
  // (o nome real do emoji Chaos no Discord pode ser diferente de "kakeraC")
  if (allowed.some((k) => k.toLowerCase() === "kakerac")) {
    if (lower.startsWith("kakera") && !KNOWN_NON_CHAOS_KAKERA.includes(lower)) {
      return true;
    }
  }

  return false;
}

function isClaimEmoji(emojiName: string | null | undefined): boolean {
  if (!emojiName) return false;
  if (CLAIM_EMOJI_NAMES.includes(emojiName)) return true;
  const lower = emojiName.toLowerCase();
  return lower.includes("heart") || lower.includes("coracao");
}

// Detecta emojis de ourosfera — qualquer variante
// Mudae usa nomes como: ouroSfera, ouroSferaB, ouroSferaT, ouroSferaG, ouroSferaY,
// ouroSferaO, ouroSferaR, ouroSferaW, ouroSferaL, ouroSferaC, etc.
function isSphereEmoji(emojiName: string | null | undefined): boolean {
  if (!emojiName) return false;
  const lower = emojiName.toLowerCase();
  return (
    lower.includes("esfera") ||
    lower.startsWith("ouro") ||
    lower.includes("sphere") ||
    lower.includes("orb") ||
    lower.includes("gem") ||
    lower.includes("bola")
  );
}

// Kakera buttons: customId contém "k" entre dígitos (ex: 123k456.7k0)
// Claim buttons: customId contém "p" entre dígitos (ex: 123p456.7p0)
// Sphere buttons: customId provavelmente contém "o" (ourosfera) ou letra diferente
function isSphereButton(customId: string, emojiName: string): boolean {
  if (isSphereEmoji(emojiName)) return true;
  // Se o emoji não é kakera nem claim, pode ser esfera
  const isKakera = /^\d+k\d/.test(customId);
  const isClaim = /^\d+p\d/.test(customId);
  // Se parece um customId do Mudae mas não é kakera nem claim = provavelmente esfera
  if (!isKakera && !isClaim && /^\d{15,}/.test(customId)) return true;
  return false;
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


// Sessão de extração de personagens iniciada com ?r
interface ExtractSession {
  mudaeMsgId: string;        // ID da mensagem Mudae sendo rastreada
  channelId: string;         // Canal onde a sessão está ativa
  names: Set<string>;        // Nomes acumulados de todas as páginas
  pageCount: number;         // Quantas páginas foram vistas
  startedAt: number;         // Timestamp de início (para expirar sessões velhas)
}

// Extrai nomes de personagens do embed de uma mensagem do Mudae
function extractNamesFromEmbed(embed: any): string[] {
  const desc: string = embed?.description ?? "";
  if (!desc.trim()) return [];

  // Remove caracteres decorativos do início de cada linha (ex: zero-width spaces, asteriscos)
  // e split por quebras de linha / "$"
  return desc
    .split(/\n/)
    .map((line: string) => {
      let l = line.replace(/[\u200b\u200c\u200d\u00ad]/g, "").trim();

      // Ignora linhas de stats e paginação (AVG, Top N value, Total value, kakera, Page)
      if (/^(AVG|Top|Total|kakera)\b/i.test(l)) return "";
      if (/^page\s+\d/i.test(l)) return "";

      // Formato ranking COM dono (contém "=>"): "#2-Zero Two💗=> dono" ou "#2 - Zero Two 💗 => dono"
      if (l.includes("=>")) {
        // Pega tudo ANTES do "=>" e remove o prefixo "#rank-" ou "#rank - "
        let name = l.slice(0, l.indexOf("=>")).trim();
        // Remove prefixo de rank: "#2-", "#14.464-", "#2 - ", "#2 – " (hífens normais/em-dash/en-dash)
        name = name.replace(/^#[\d.,]+\s*[-–—]\s*/, "");
        // Remove emoji no final (surrogates e símbolos de coração)
        name = name.replace(/[\uD800-\uDFFF\u2764\u2665\uFE0F\s]+$/, "").trim();
        if (name.length > 0 && name.length < 80) return name;
      }

      // Formato ranking SEM dono: "#1 - Hatsune Miku 4x | 🖼️" / "#10 - Satoru Gojo" / "#15 - Mikasa 5x"
      const rankPrefix = l.match(/^#[\d.,]+\s*-\s*(.+)/);
      if (rankPrefix) {
        let name = rankPrefix[1];
        // Remove tudo a partir do " | " (separador de emoji/imagem)
        const pi = name.indexOf(" | ");
        if (pi !== -1) name = name.slice(0, pi);
        // Remove emojis do final
        name = name.replace(/[\u{1F300}-\u{1FAFF}]+\s*$/gu, "");
        // Remove sufixo de quantidade " 4x", " 8x", etc.
        name = name.replace(/\s+\d+x\s*$/i, "").trim();
        if (name.length > 0 && name.length < 80) return name;
      }

      // Formato $wly!= / soul list: "Nome ✅⭐🔒 +100% (Soulkeys: X.XXX)"
      // Remove (Soulkeys: ...) e variações
      l = l.replace(/\s*\(Soulkeys\s*:[^)]*\)/gi, "");
      // Remove boosts: +100%, +225%
      l = l.replace(/\s*\+[\d.,]+%/g, "");
      // Remove emojis de status (✅ ⭐ 🔒 e emojis Unicode em geral)
      l = l.replace(/[\u2705\u2B50\u{1F512}\u{1F300}-\u{1FAFF}]/gu, "");

      // Remove cifrão inicial (personagem superada)
      l = l.replace(/^\s*\$\s*/, "");

      // Remove alias: tudo a partir de " | "
      const pipeIdx = l.indexOf(" | ");
      if (pipeIdx !== -1) l = l.slice(0, pipeIdx);

      // Limpa bold, estrelas, quantidade ($sl: " 8x")
      l = l
        .replace(/\s*\*\*\s*/g, "")
        .replace(/\s*⭐\s*/g, "")
        .replace(/\s+\d+x\s*$/i, "")
        .replace(/\s{2,}/g, " ")
        .trim();

      return l;
    })
    .filter((name: string) => name.length > 0 && name.length < 80);
}

export class ClaimReactBot {
  private client: Client;
  private config: ClaimReactConfig;
  private running = false;
  // Controla mensagens já processadas para evitar dupla reação
  private processedMessages = new Set<string>();
  // Timer do $dk diário
  private dkInterval: ReturnType<typeof setInterval> | null = null;
  // Evita enviar $dk múltiplas vezes em sequência
  private lastDkSentAt = 0;
  // Sessões de extração ?r / ?o (mapeadas por userId → sessão ativa)
  private extractSessions = new Map<string, ExtractSession>();

  constructor(config: ClaimReactConfig) {
    this.config = config;
    // partials necessários para receber messageReactionAdd mesmo quando
    // a mensagem/usuário não estão em cache (discord.js-selfbot-v13)
    this.client = new Client({
      checkUpdate: false,
      partials: ["MESSAGE", "CHANNEL", "REACTION", "USER"],
    } as any);
  }

  getPing(): number {
    return (this.client.ws as any)?.ping ?? -1;
  }

  private delay(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  // Envia $dk em todos os canais de react para repor o poder de reação
  private async sendDkToAllChannels(reason: string) {
    const now = Date.now();
    // Cooldown de 5 minutos entre envios de $dk para evitar spam
    if (now - this.lastDkSentAt < 5 * 60 * 1000) return;
    this.lastDkSentAt = now;

    const channels = this.config.reactChannelIds;
    if (!channels.length) return;
    console.log(`[AutoReact] 💠 Enviando $dk (${reason}) em ${channels.length} canal(is)...`);
    for (const channelId of channels) {
      try {
        const ch = this.client.channels.cache.get(channelId) as any;
        if (ch?.send) {
          await ch.send("$dk");
          console.log(`[AutoReact] ✅ $dk enviado no canal ${channelId}`);
        }
      } catch (e: any) {
        console.error(`[AutoReact] ❌ Erro ao enviar $dk no canal ${channelId}: ${e?.message}`);
      }
      await this.delay(1000);
    }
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

    const channelId = msg.channel?.id ?? msg.channelId;

    // Log todos os botões disponíveis para diagnóstico
    for (const row of components) {
      for (const btn of (row.components ?? [])) {
        console.log(`[AutoReact] 🔎 Botão disponível: type="${btn.type}" emoji="${btn.emoji?.name}" customId="${btn.customId}" disabled=${btn.disabled}`);
      }
    }

    let clicked = false;
    for (const row of components) {
      for (const button of (row.components ?? [])) {
        // discord.js-selfbot-v13 pode retornar type como string "BUTTON" ou número 2
        const isBtn = button.type === "BUTTON" || button.type === 2;
        if (!isBtn || button.disabled) continue;

        const emojiName: string = button.emoji?.name ?? "";
        if (!isKakeraEmoji(emojiName, allowed)) continue;

        const isChaos = !KNOWN_NON_CHAOS_KAKERA.includes(emojiName.toLowerCase()) && emojiName.toLowerCase().startsWith("kakera");
        console.log(`[AutoReact] 🎯 Botão kakera "${emojiName}"${isChaos ? " (Chaos!)" : ""} detectado no canal ${channelId}! Clicando...`);
        try {
          await msg.clickButton(button.customId);
          console.log(`[AutoReact] ✅ Botão kakera "${emojiName}" clicado com sucesso!`);
          clicked = true;
          pushActivity({
            type: "react",
            guildId: msg.guild?.id ?? msg.guildId ?? "",
            channelId: msg.channel?.id ?? msg.channelId ?? "",
            discordUsername: this.client.user?.username ?? "",
            discordUserId: this.client.user?.id ?? "",
            botOwner: this.config.ownerUsername,
            detail: emojiName,
          });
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
      console.log(`[ClaimReact] AutoSphere: ${this.config.enableAutoSphere} | canais esfera: [${this.config.sphereChannelIds.join(", ") || "nenhum (usa canais react)"}]`);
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
    // Também processa comandos (!1/!2 para todos, !c/!pr para admin)
    // ============================================================
    this.client.on("messageCreate", async (msg) => {
      try {
        // ---- COMANDOS SELF: !1 liga, !2 desliga — para qualquer usuário ----
        if (msg.author.id === this.client.user?.id) {
          const text = msg.content.trim();

          // !e <cmd> — muda o giroCommand em tempo real
          const eMatch = text.match(/^!e\s+(\S+.*)$/i);
          if (eMatch && this.config.onSetCommand) {
            const newCmd = eMatch[1].trim();
            const E = String.fromCharCode(27);
            const R   = `${E}[0m`;
            const CYN = `${E}[1;36m`;
            const YEL = `${E}[1;33m`;
            const GN  = `${E}[0;32m`;
            const W   = "═".repeat(38);
            try {
              const setResult = await this.config.onSetCommand(newCmd);
              const oldCmd = setResult.oldCmd;
              const ansi = [
                `${GN}╔${W}╗${R}`,
                `${GN}║${R}`,
                `${GN}║${R}   ${YEL}◈  COMANDO MUDADO${R}`,
                `${GN}║${R}   ${YEL}◈  ANTES    ${CYN}${oldCmd}${R}`,
                `${GN}║${R}   ${YEL}◈  AGORA    ${CYN}${newCmd}${R}`,
                `${GN}║${R}`,
                `${GN}╚${W}╝${R}`,
              ].join("\n");
              try { await (msg.channel as any).send("```ansi\n" + ansi + "\n```"); } catch {}
            } catch (e: any) {
              console.error(`[SetCommand] Erro: ${e?.message}`);
              try { await (msg.channel as any).send(`❌ Erro ao mudar comando: ${e?.message}`); } catch {}
            }
            return;
          }
        }

        if (this.config.onSelfCommand && msg.author.id === this.client.user?.id) {
          const text = msg.content.trim();
          if (text === "!1" || text === "!2") {
            const cmd = text === "!1" ? "start" : "stop";
            console.log(`[SelfCommand] Comando ${text} detectado para ${this.client.user?.username}`);
            try {
              const result = await this.config.onSelfCommand(cmd);
              const E = String.fromCharCode(27);
              const R    = `${E}[0m`;
              const BOLD = `${E}[1m`;
              const RED  = `${E}[1;31m`;
              const GRN  = `${E}[1;32m`;
              const CYN  = `${E}[1;36m`;
              const YEL  = `${E}[1;33m`;
              const WHT  = `${E}[0;37m`;
              const W = "═".repeat(33);
              if (result.active) {
                // Mensagem de LIGADO — bordas verdes
                const GN = `${E}[0;32m`;
                const ansi = [
                  `${GN}╔${W}╗${R}`,
                  `${GN}║${R}                                 ${GN}║${R}`,
                  `${GN}║${R}   ${GRN}${BOLD}▶  AUTO GIRO  LIGADO  ✔${R}          ${GN}║${R}`,
                  `${GN}║${R}   ${WHT}Conta: ${CYN}${this.client.user?.username ?? "?"}${R}`,
                  `${GN}║${R}                                 ${GN}║${R}`,
                  `${GN}╚${W}╝${R}`,
                ].join("\n");
                try {
                  await (msg.channel as any).send("```ansi\n" + ansi + "\n```");
                } catch (sendErr: any) {
                  console.error(`[SelfCommand] Falha ao enviar mensagem: ${sendErr?.message}`);
                }
              } else {
                // Mensagem de DESLIGADO — bordas vermelhas
                const ansi = [
                  `${RED}╔${W}╗${R}`,
                  `${RED}║${R}                                 ${RED}║${R}`,
                  `${RED}║${R}   ${YEL}${BOLD}■  AUTO GIRO  DESLIGADO  ✘${R}       ${RED}║${R}`,
                  `${RED}║${R}   ${WHT}Conta: ${CYN}${this.client.user?.username ?? "?"}${R}`,
                  `${RED}║${R}                                 ${RED}║${R}`,
                  `${RED}╚${W}╝${R}`,
                ].join("\n");
                try {
                  await (msg.channel as any).send("```ansi\n" + ansi + "\n```");
                } catch (sendErr: any) {
                  console.error(`[SelfCommand] Falha ao enviar mensagem: ${sendErr?.message}`);
                }
              }
            } catch (e: any) {
              console.error(`[SelfCommand] Erro: ${e?.message}`);
            }
            return;
          }
        }

        // ---- COMANDOS !r / !o: extração de nomes — somente a própria conta do selfbot ----
        if (msg.author.id === this.client.user?.id) {
          const text = msg.content.trim();
          const userId = msg.author.id;

          // !o — envia a lista completa acumulada da sessão ativa
          if (text === "!o") {
            const session = this.extractSessions.get(userId);
            if (!session) {
              try { await (msg.channel as any).send(`❌ <@${userId}>, você não tem sessão ativa.\n💡 Responda à mensagem do Mudae com \`!r\` primeiro`); } catch {}
            } else {
              this.extractSessions.delete(userId);
              const nameList = [...session.names];
              if (nameList.length === 0) {
                try { await (msg.channel as any).send(`⚠️ Nenhum personagem encontrado na sessão.`); } catch {}
              } else {
                const chunks: string[] = [];
                let cur = "";
                for (const name of nameList) {
                  const part = cur ? `$${name}` : name;
                  if (cur.length + part.length > 1900) { chunks.push(cur); cur = name; }
                  else { cur += part; }
                }
                if (cur) chunks.push(cur);
                for (const chunk of chunks) {
                  try { await (msg.channel as any).send(chunk); } catch {}
                }
                console.log(`[Extract] !o — ${msg.author.username} — ${nameList.length} personagens em ${chunks.length} msg(s)`);
              }
            }
            return;
          }

          // !r — inicia extração respondendo a uma mensagem do Mudae
          if (text === "!r" && msg.reference?.messageId) {
            const refMsgId = msg.reference.messageId;
            let refMsg: any = null;
            try { refMsg = await (msg.channel as any).messages.fetch(refMsgId); } catch {}

            if (!refMsg || refMsg.author?.id !== MUDAE_ID) {
              try { await (msg.channel as any).send(`❌ Você deve **responder** à mensagem do Mudae com \`!r\``); } catch {}
              return;
            }

            const embed = refMsg.embeds?.[0];
            const namesFound = embed ? extractNamesFromEmbed(embed) : [];

            const session: ExtractSession = {
              mudaeMsgId: refMsgId,
              channelId: msg.channel.id,
              names: new Set(namesFound),
              pageCount: 1,
              startedAt: Date.now(),
            };
            this.extractSessions.set(userId, session);

            // Limpa sessões antigas (> 10 minutos)
            const now = Date.now();
            for (const [uid, s] of this.extractSessions) {
              if (now - s.startedAt > 10 * 60 * 1000) this.extractSessions.delete(uid);
            }

            try { await (msg.channel as any).send(`✅ Extração iniciada para <@${userId}>!\n📄 **Página 1** → ${namesFound.length} personagens\n\n💡 **Próximos passos:**\n1️⃣ Clique nos botões ➡️ para navegar\n2️⃣ Quando terminar, digite \`!o\`\n3️⃣ O bot enviará a lista completa!\n\nℹ️ O bot detecta mudanças de página automaticamente`); } catch {}
            console.log(`[Extract] !r — ${msg.author.username} — msg ${refMsgId}, ${namesFound.length} nomes na pág 1`);
            return;
          }
        }

        // ---- COMANDOS ADMIN: só processa mensagens da própria conta ----
        if (this.config.onAdminCommand && msg.author.id === this.client.user?.id) {
          const text = msg.content.trim();
          const match = text.match(/^!(c|pr)(?:\s+(\S+))?$/i);
          if (match) {
            const cmd = match[1].toLowerCase() === "c" ? "start" : "stop";
            const targetUser = match[2] ?? undefined;
            console.log(`[AdminController] Comando !${match[1]}${targetUser ? ` ${targetUser}` : ""} detectado`);
            try {
              const result = await this.config.onAdminCommand(cmd, targetUser);

              if (cmd === "start") {
                const userName = (result as any).targetName ?? this.client.user?.username ?? "desconhecido";
                const userId = this.client.user?.id ?? "desconhecido";
                const pingMs = (result as any).targetPing ?? (this.client.ws as any)?.ping ?? -1;
                const channelId = msg.channel.id;
                const botsLine = result.activeBotNames.join("  •  ") || "Nenhum";

                const E = String.fromCharCode(27);
                const R    = `${E}[0m`;
                const B    = `${E}[1m`;
                const RED  = `${E}[1;31m`;
                const CYAN = `${E}[1;36m`;
                const YEL  = `${E}[1;33m`;
                const WHT  = `${E}[0;37m`;
                const MAG  = `${E}[0;35m`;
                const pingColor = pingMs < 80
                  ? `${E}[1;32m`
                  : pingMs < 150
                  ? `${E}[1;33m`
                  : `${E}[1;31m`;

                const W = "═".repeat(47);
                const ansiBlock = [
                  `${RED}╔${W}╗${R}`,
                  `${RED}║${R}`,
                  `${RED}║${R}      ${CYAN}⚡   A U T O   G I R O   —   O N L I N E${R}`,
                  `${RED}║${R}`,
                  `${RED}╠${W}╣${R}`,
                  `${RED}║${R}`,
                  `${RED}║${R}   ${YEL}◈  PERFIL   ${WHT}${userName}${R}`,
                  `${RED}║${R}   ${YEL}◈  ID       ${WHT}${userId}${R}`,
                  `${RED}║${R}   ${YEL}◈  PING     ${pingColor}${pingMs} ms${R}`,
                  `${RED}║${R}   ${YEL}◈  CANAL    ${CYAN}${channelId}${R}`,
                  `${RED}║${R}   ${YEL}◈  BOTS     ${MAG}${botsLine}${R}`,
                  `${RED}║${R}`,
                  `${RED}╚${W}╝${R}`,
                ].join("\n");

                const content = "```ansi\n" + ansiBlock + "\n```";
                try { await (msg.channel as any).send(content); } catch {}
              } else {
                try { await (msg.channel as any).send(result.text); } catch {}
              }
            } catch (e: any) {
              console.error(`[AdminController] Erro ao executar comando: ${e?.message}`);
              try { await (msg.channel as any).send(`❌ Erro: ${e?.message}`); } catch {}
            }
            return;
          }
        }

        if (msg.author.id !== MUDAE_ID) return;
        const channelId = msg.channel.id;
        const isReactChannel = this.config.reactChannelIds.includes(channelId);
        const isClaimChannel = this.config.claimChannelIds.includes(channelId);
        const isSphereChannel = this.config.sphereChannelIds.includes(channelId);

        if (!isReactChannel && !isClaimChannel && !isSphereChannel) return;

        // ---- AUTO REACT: coleta kakeras via botão ou reação ----
        if (this.config.enableAutoReact && isReactChannel) {
          const msgId = msg.id;
          const hasEmbeds = (msg.embeds?.length ?? 0) > 0;
          const hasComponents = (msg.components?.length ?? 0) > 0;

          // Processa: mensagens com embeds OU mensagens com botões sem embed
          // (Kakera Chaos pode aparecer como mensagem sem embed mas com botões de kakera)
          if ((hasEmbeds || hasComponents) && !this.processedMessages.has(msgId)) {
            this.processedMessages.add(msgId);
            // Limpa set se ficar grande
            if (this.processedMessages.size > 500) {
              const arr = [...this.processedMessages];
              arr.slice(0, 200).forEach((id) => this.processedMessages.delete(id));
            }

            const embedTitle = msg.embeds[0]?.author?.name ?? msg.embeds[0]?.title ?? msg.content?.slice(0, 40) ?? "(mensagem Mudae)";

            if (hasComponents) {
              // MÉTODO PRINCIPAL: Mudae moderno usa botões (components)
              // Inclui Kakera Chaos (mais botões que o normal) e rolls regulares
              console.log(`[AutoReact] 🔍 Mudae detectado no canal ${channelId}: "${embedTitle}" — verificando botões...`);
              await this.clickKakeraButtons(msg);
            } else if (hasEmbeds) {
              // FALLBACK: Mudae legacy usa emoji reactions via messageReactionAdd (event-driven, sem delay)
              // reactToKakera aqui serve apenas como safety net caso messageReactionAdd não dispare
              console.log(`[AutoReact] 🔍 Embed Mudae detectado no canal ${channelId}: "${embedTitle}" — aguardando reações...`);
              await this.reactToKakera(msg);
            }
          }

        }

        // ---- AUTO SPHERE: clica em qualquer ourosfera que aparecer ----
        // Esferas aparecem em mensagens de roll (canais react) OU canais dedicados de esfera
        const isSphereEligible = isSphereChannel || (this.config.enableAutoSphere && isReactChannel);
        if (this.config.enableAutoSphere && isSphereEligible) {
          const hasComponents = (msg.components?.length ?? 0) > 0;
          if (hasComponents) {
            const components: any[] = msg.components ?? [];
            for (const row of components) {
              for (const button of (row.components ?? [])) {
                const isBtn = button.type === "BUTTON" || button.type === 2;
                if (!isBtn || button.disabled) continue;
                const emojiName: string = button.emoji?.name ?? "";
                const emojiId: string = button.emoji?.id ?? "";
                const customId: string = button.customId ?? "";
                if (!isSphereButton(customId, emojiName)) continue;
                console.log(`[AutoSphere] 🌟 Ourosfera "${emojiName}" detectada no canal ${channelId}! Clicando...`);
                try {
                  await msg.clickButton(customId);
                  console.log(`[AutoSphere] ✅ Ourosfera "${emojiName}" clicada!`);
                  pushActivity({
                    type: "sphere",
                    guildId: msg.guild?.id ?? msg.guildId ?? "",
                    channelId: msg.channel?.id ?? msg.channelId ?? "",
                    discordUsername: this.client.user?.username ?? "",
                    discordUserId: this.client.user?.id ?? "",
                    botOwner: this.config.ownerUsername,
                    detail: emojiName,
                  });
                } catch (e: any) {
                  const errMsg: string = e?.message ?? "";
                  if (errMsg.includes("No responsed") || errMsg.includes("response")) {
                    console.log(`[AutoSphere] ⏱️ Ourosfera "${emojiName}" — outro clicou primeiro`);
                  } else {
                    console.error(`[AutoSphere] ❌ Erro ao clicar ourosfera "${emojiName}": ${errMsg}`);
                  }
                }
              }
            }
          }
        }

        // ---- DETECÇÃO DE COOLDOWN → envia $dk ----
        // Mensagem: "bandidottz3, Você não pode reagir a um kakera antes 2 min. ($ku)"
        // Dispara em qualquer canal monitorado, independente de enableAutoReact
        if (this.config.autoDk) {
          const content = (msg.content ?? "").toLowerCase();
          const isCooldownMsg =
            content.includes("não pode reagir a um kakera antes") ||
            content.includes("cannot react to a kakera before") ||
            content.includes("no puedes reaccionar a un kakera antes") ||
            content.includes("($ku)");
          if (isCooldownMsg) {
            const now = Date.now();
            if (now - this.lastDkSentAt >= 5 * 60 * 1000) {
              this.lastDkSentAt = now;
              console.log(`[AutoReact] ⚡ Cooldown detectado! Enviando $dk no canal ${channelId}...`);
              try {
                await (msg.channel as any).send("$dk");
                console.log(`[AutoReact] ✅ $dk enviado no canal ${channelId}`);
              } catch (e: any) {
                console.error(`[AutoReact] ❌ Erro ao enviar $dk: ${e?.message}`);
              }
            }
          }
        }

        // ---- AUTO CLAIM: verifica wishlist e reivindica ----
        if (!this.config.enableAutoClaim || !isClaimChannel) return;

        // Verifica se o servidor está bloqueado pelo ADM
        const guildId: string | undefined = (msg.guild?.id ?? msg.guildId) as string | undefined;
        if (guildId && this.config.blockedGuildIds?.has(guildId)) {
          console.log(`[AutoClaim] ⛔ Servidor ${guildId} está desabilitado pelo ADM — claim ignorado no canal ${channelId}`);
          return;
        }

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

        // Aguarda brevemente o Mudae adicionar o botão de claim (❤️)
        await this.delay(300);

        // Busca mensagem atualizada para ter os components em cache
        let targetMsg: any = msg;
        try {
          targetMsg = await (msg.channel as any).messages.fetch(msg.id);
        } catch {}

        let claimed = false;

        // MÉTODO 1: Procura botão de claim (❤️) nos components do Mudae e clica nele
        const components: any[] = targetMsg.components ?? [];
        for (const row of components) {
          for (const button of (row.components ?? [])) {
            // discord.js-selfbot-v13 pode retornar type como "BUTTON" ou 2
            const isBtn = button.type === "BUTTON" || button.type === 2;
            if (!isBtn || button.disabled) continue;
            const emojiName: string = button.emoji?.name ?? "";
            if (!isClaimEmoji(emojiName)) continue;

            try {
              await targetMsg.clickButton(button.customId);
              console.log(`[AutoClaim] ✅ Claim "${characterName}" clicado com botão ${emojiName}`);
              claimed = true;
            } catch (e: any) {
              const errMsg: string = e?.message ?? "";
              if (errMsg.includes("No responsed") || errMsg.includes("response")) {
                console.log(`[AutoClaim] ⏱️ Botão claim não respondeu (outro usuário clicou primeiro)`);
              } else {
                console.error(`[AutoClaim] ❌ Erro ao clicar botão claim: ${errMsg}`);
              }
            }
            break;
          }
          if (claimed) break;
        }

        // MÉTODO 2: Fallback — Mudae legacy usa emoji reaction (❤️) em vez de botão
        if (!claimed) {
          const reactionCache: Map<any, any> = targetMsg?.reactions?.cache ?? new Map();
          for (const [, reaction] of reactionCache) {
            const emojiName = reaction?.emoji?.name ?? "";
            if (!isClaimEmoji(emojiName)) continue;
            const emojiId = reaction?.emoji?.id ?? null;
            const emojiStr = emojiId ? `${emojiName}:${emojiId}` : emojiName;
            try {
              await targetMsg.react(emojiStr);
              console.log(`[AutoClaim] ✅ Claim "${characterName}" via reação ${emojiStr}`);
              claimed = true;
            } catch (e: any) {
              console.error(`[AutoClaim] ❌ Erro ao reagir para claim: ${e?.message}`);
            }
            break;
          }
        }

        if (!claimed) {
          console.log(`[AutoClaim] ⚠️ Nenhum método de claim encontrado para "${characterName}"`);
        } else {
          pushActivity({
            type: "claim",
            guildId: guildId ?? "",
            channelId,
            discordUsername: this.client.user?.username ?? "",
            discordUserId: this.client.user?.id ?? "",
            botOwner: this.config.ownerUsername,
            detail: characterName,
          });
          if (this.config.onClaimSuccess) {
            try {
              this.config.onClaimSuccess({
                characterName,
                channelId,
                guildId: guildId ?? "",
                superada,
              });
            } catch {}
          }
        }
      } catch (e: any) {
        console.error("[ClaimReact] Erro no messageCreate:", e?.message);
      }
    });

    // ============================================================
    // AUTO SPHERE VIA EDIÇÃO + EXTRAÇÃO DE PÁGINAS (!r / !o)
    // Mudae edita a mensagem de roll ao navegar com ➡️
    // ============================================================
    this.client.on("messageUpdate", async (_oldMsg, newMsg) => {
      // ---- AUTO SPHERE: cada bloco usa IIFE para que return não saia do handler ----
      await (async () => {
        try {
          if (!this.config.enableAutoSphere) return;
          const msg: any = newMsg.partial ? await newMsg.fetch().catch(() => null) : newMsg;
          if (!msg) return;
          if (msg.author?.id !== MUDAE_ID) return;

          const channelId: string = msg.channel?.id ?? msg.channelId ?? "";
          const isReactChannel = this.config.reactChannelIds.includes(channelId);
          const isSphereChannel = this.config.sphereChannelIds.includes(channelId);
          if (!isReactChannel && !isSphereChannel) return;

          const components: any[] = msg.components ?? [];
          for (const row of components) {
            for (const button of (row.components ?? [])) {
              const isBtn = button.type === "BUTTON" || button.type === 2;
              if (!isBtn || button.disabled) continue;
              const emojiName: string = button.emoji?.name ?? "";
              const customId: string = button.customId ?? "";
              if (!isSphereButton(customId, emojiName)) continue;

              const sphereKey = `sphere_${msg.id}_${customId}`;
              if (this.processedMessages.has(sphereKey)) continue;
              this.processedMessages.add(sphereKey);

              console.log(`[AutoSphere] 🌟 Ourosfera "${emojiName}" via edição no canal ${channelId}! Clicando...`);
              try {
                await msg.clickButton(button.customId);
                console.log(`[AutoSphere] ✅ Ourosfera "${emojiName}" clicada (via edição)!`);
              } catch (e: any) {
                const errMsg: string = e?.message ?? "";
                if (errMsg.includes("No responsed") || errMsg.includes("response")) {
                  console.log(`[AutoSphere] ⏱️ Ourosfera "${emojiName}" — outro clicou primeiro`);
                } else {
                  console.error(`[AutoSphere] ❌ Erro ao clicar ourosfera "${emojiName}": ${errMsg}`);
                }
              }
            }
          }
        } catch (e: any) {
          console.error("[AutoSphere] Erro em messageUpdate:", e?.message);
        }
      })();

      // ---- EXTRAÇÃO DE PÁGINAS: !r / !o — todos os usuários ----
      // Mudae edita o embed ao navegar com ➡️ — acumula nomes em todas as sessões ativas.
      await (async () => {
        try {
          if (this.extractSessions.size === 0) return;

          const updatedMsg: any = newMsg.partial ? await (newMsg as any).fetch().catch(() => null) : newMsg;
          if (!updatedMsg) return;
          if (updatedMsg.author?.id !== MUDAE_ID) return;

          const embed = updatedMsg.embeds?.[0];
          if (!embed) return;

          // Verifica todas as sessões ativas para ver se alguma rastreia esta mensagem
          for (const [uid, session] of this.extractSessions) {
            if (updatedMsg.id !== session.mudaeMsgId) continue;

            const newNames = extractNamesFromEmbed(embed);
            const beforeCount = session.names.size;
            for (const name of newNames) session.names.add(name);
            const added = session.names.size - beforeCount;
            session.pageCount++;

            console.log(`[Extract] 📄 Página ${session.pageCount} (user ${uid}) — +${added} nomes (total: ${session.names.size})`);
          }
        } catch (e: any) {
          console.error("[Extract] Erro em messageUpdate:", e?.message);
        }
      })();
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
    if (this.dkInterval) {
      clearInterval(this.dkInterval);
      this.dkInterval = null;
    }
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
