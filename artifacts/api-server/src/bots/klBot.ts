import { Client } from "discord.js-selfbot-v13";

const MUDAE_ID = "432610292342587392";

export interface KLConfig {
  token: string;
  channelIds: string[];
  klNumber: number;
  intervalo: number;
  delayArlp: number;
  delayReenvio: number;
}

interface ChannelState {
  aguardandoConfirmacao: boolean;
}

export class KLBot {
  private client: Client;
  private config: KLConfig;
  private loopAtivo = true;
  private channelStates = new Map<string, ChannelState>();
  private loopTimers: NodeJS.Timeout[] = [];
  private running = false;

  constructor(config: KLConfig) {
    this.config = config;
    this.client = new Client({ checkUpdate: false } as any);
  }

  private delay(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  private getState(channelId: string): ChannelState {
    if (!this.channelStates.has(channelId)) {
      this.channelStates.set(channelId, { aguardandoConfirmacao: false });
    }
    return this.channelStates.get(channelId)!;
  }

  private async enviarKL(channel: any) {
    try {
      await channel.send(`$kl ${this.config.klNumber}`);
      console.log(`[KL Bot] Enviou $kl ${this.config.klNumber} no canal ${channel.id}`);
    } catch (e) {
      console.error(`[KL Bot] Erro ao enviar $kl no canal ${channel.id}:`, e);
    }
  }

  async start() {
    if (this.running) return;
    this.running = true;
    this.loopAtivo = true;

    this.client.on("ready", async () => {
      console.log(`[KL Bot] Logado como ${this.client.user?.tag}`);

      const channels: any[] = [];
      for (const id of this.config.channelIds) {
        try {
          const ch = await this.client.channels.fetch(id);
          if (ch) channels.push(ch);
        } catch (e) {
          console.error(`[KL Bot] Erro ao buscar canal ${id}:`, e);
        }
      }

      for (const channel of channels) {
        const loopFn = async () => {
          while (this.loopAtivo) {
            await this.enviarKL(channel);
            await this.delay(this.config.intervalo);
          }
        };
        loopFn();
      }
    });

    this.client.on("messageCreate", async (mensagem) => {
      if (
        !this.config.channelIds.includes(mensagem.channel.id) ||
        mensagem.author.id !== MUDAE_ID
      ) return;

      const state = this.getState(mensagem.channel.id);
      const conteudo = mensagem.content;
      const lower = conteudo.toLowerCase();
      const channel = mensagem.channel;

      // Muitos pins / insignias (PT / EN / ES / FR)
      const ePinsCheiOs =
        lower.includes("você tem muitos pins") ||
        lower.includes("you have too many pins") ||
        lower.includes("tienes demasiados pins") ||
        lower.includes("tienes muchas insignias") ||
        lower.includes("muchas insignias") ||
        lower.includes("tu as trop d") ||
        lower.includes("vous avez trop d") ||
        lower.includes("too many pins") ||
        lower.includes("muitos pins") ||
        lower.includes("demasiados pins") ||
        lower.includes("libera tus duplicados") ||
        lower.includes("libere seus duplicados") ||
        lower.includes("free your duplicates") ||
        (lower.includes("trop d'") && lower.includes("pingle"));

      // Sem kakera (PT / EN / ES / FR)
      const eSemKakera =
        lower.includes("você não tem kakera suficiente") ||
        lower.includes("you don't have enough kakera") ||
        lower.includes("no tienes suficiente kakera") ||
        lower.includes("tu n'as pas assez de kakera") ||
        lower.includes("not enough kakera") ||
        lower.includes("kakera suficiente") ||
        lower.includes("suficiente kakera") ||
        lower.includes("assez de kakera");

      // Confirmação de gasto (PT / EN / ES / FR)
      const eConfirmacao =
        lower.includes("você deseja gastar") ||
        lower.includes("do you want to spend") ||
        lower.includes("quieres gastar") ||
        lower.includes("deseas gastar") ||
        lower.includes("veux-tu dépenser") ||
        lower.includes("voulez-vous dépenser");

      // Comando sendo processado (PT / EN / ES / FR)
      const eProcessando =
        lower.includes("a kakera command is being processed") ||
        lower.includes("um comando kakera está sendo processado") ||
        lower.includes("un comando kakera está siendo procesado") ||
        lower.includes("une commande kakera est en cours") ||
        lower.includes("kakera command is being processed") ||
        lower.includes("comando kakera está");

      if (ePinsCheiOs) {
        try {
          await (channel as any).send("$arlp");
          console.log(`[KL Bot] Enviou $arlp (pins cheios) no canal ${channel.id}`);
          await this.delay(this.config.delayArlp);
          await this.enviarKL(channel);
        } catch (e) {
          console.error("[KL Bot] Erro ao enviar $arlp:", e);
        }
      } else if (eSemKakera) {
        console.log(`[KL Bot] Sem kakera suficiente, parando loop no canal ${channel.id}`);
        this.loopAtivo = false;
      } else if (eConfirmacao && !state.aguardandoConfirmacao) {
        state.aguardandoConfirmacao = true;
        try {
          await (channel as any).send("y");
          console.log(`[KL Bot] Confirmou gasto (y) no canal ${channel.id}`);
        } catch (e) {
          console.error("[KL Bot] Erro ao enviar y:", e);
        }
      } else if (eProcessando) {
        await this.delay(this.config.delayReenvio);
        await this.enviarKL(channel);
      } else {
        state.aguardandoConfirmacao = false;
      }
    });

    this.client.on("messageReactionAdd", async (reaction, user) => {
      if (
        !this.config.channelIds.includes(reaction.message.channel.id) ||
        reaction.emoji.name !== "🛑" ||
        user.id !== MUDAE_ID ||
        reaction.message.author?.id !== this.client.user?.id ||
        !reaction.message.content?.startsWith("$kl")
      ) return;

      await this.delay(this.config.delayReenvio);
      try {
        await (reaction.message.channel as any).send(`$kl ${this.config.klNumber}`);
        console.log(`[KL Bot] Reenvio por reação 🛑 no canal ${reaction.message.channel.id}`);
      } catch (e) {
        console.error("[KL Bot] Erro no reenvio por reação:", e);
      }
    });

    try {
      await this.client.login(this.config.token);
    } catch (e) {
      console.error("[KL Bot] Erro ao fazer login:", e);
      this.running = false;
    }
  }

  async stop() {
    this.loopAtivo = false;
    this.running = false;
    for (const t of this.loopTimers) clearTimeout(t);
    this.loopTimers = [];
    this.channelStates.clear();
    try {
      this.client.destroy();
    } catch (_) {}
    this.client = new Client({ checkUpdate: false } as any);
    console.log("[KL Bot] Parado e cliente destruído");
  }

  isRunning() {
    return this.running;
  }

  updateConfig(config: Partial<KLConfig>) {
    this.config = { ...this.config, ...config };
  }
}

const klBots = new Map<string, KLBot>();

export function getKLBot(username: string): KLBot | undefined {
  return klBots.get(username);
}

export async function startKLBot(username: string, config: KLConfig): Promise<void> {
  const existing = klBots.get(username);
  if (existing) await existing.stop();

  const bot = new KLBot(config);
  klBots.set(username, bot);
  await bot.start();
}

export async function stopKLBot(username: string): Promise<void> {
  const bot = klBots.get(username);
  if (bot) {
    await bot.stop();
    klBots.delete(username);
  }
}
