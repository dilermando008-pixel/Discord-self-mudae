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
      const channel = mensagem.channel;

      // Muitos pins (PT / EN / ES / FR)
      const ePinsCheiOs =
        conteudo.includes("você tem muitos pins") ||
        conteudo.includes("you have too many pins") ||
        conteudo.includes("tienes demasiados pins") ||
        conteudo.includes("tu as trop d'épingles") ||
        conteudo.includes("vous avez trop d'épingles");

      // Sem kakera (PT / EN / ES / FR)
      const eSemKakera =
        conteudo.includes("você não tem kakera suficiente") ||
        conteudo.includes("you don't have enough kakera") ||
        conteudo.includes("no tienes suficiente kakera") ||
        conteudo.includes("tu n'as pas assez de kakera");

      // Confirmação de gasto (PT / EN / ES / FR)
      const eConfirmacao =
        conteudo.includes("Você deseja gastar") ||
        conteudo.includes("Do you want to spend") ||
        conteudo.includes("¿Quieres gastar") ||
        conteudo.includes("¿Deseas gastar") ||
        conteudo.includes("Veux-tu dépenser") ||
        conteudo.includes("Voulez-vous dépenser");

      // Comando sendo processado (PT / EN / ES / FR)
      const eProcessando =
        conteudo.includes("A kakera command is being processed") ||
        conteudo.includes("Um comando kakera está sendo processado") ||
        conteudo.includes("Un comando kakera está siendo procesado") ||
        conteudo.includes("Une commande kakera est en cours");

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
