import { Client } from "discord.js-selfbot-v13";

type AdminCallback = () => Promise<void>;

let adminClient: Client | null = null;

export async function startAdminControllerBot(
  adminToken: string,
  onStartAll: AdminCallback,
  onStopAll: AdminCallback
): Promise<void> {
  if (adminClient) {
    try { await adminClient.destroy(); } catch {}
    adminClient = null;
  }

  const client = new Client({ checkUpdate: false });

  client.on("ready", () => {
    console.log(`[AdminController] ✅ Bot Admin conectado como ${client.user?.tag}`);
  });

  client.on("messageCreate", async (message) => {
    if (message.author.id !== client.user?.id) return;
    const content = message.content.trim().toLowerCase();

    if (content === "!in") {
      console.log("[AdminController] 🟢 Comando !in recebido — iniciando todos os bots...");
      try {
        await onStartAll();
        try { await message.reply("✅ Todos os bots **iniciados** para todas as contas!"); } catch {}
      } catch (e: any) {
        console.error("[AdminController] Erro ao iniciar bots:", e?.message);
      }
    } else if (content === "!pr") {
      console.log("[AdminController] 🔴 Comando !pr recebido — parando todos os bots...");
      try {
        await onStopAll();
        try { await message.reply("🛑 Todos os bots **parados** para todas as contas!"); } catch {}
      } catch (e: any) {
        console.error("[AdminController] Erro ao parar bots:", e?.message);
      }
    }
  });

  client.on("error", (err) => {
    console.error("[AdminController] Erro no cliente Discord:", err?.message ?? err);
  });

  await client.login(adminToken);
  adminClient = client;
}

export async function stopAdminControllerBot(): Promise<void> {
  if (adminClient) {
    try { await adminClient.destroy(); } catch {}
    adminClient = null;
    console.log("[AdminController] Bot Admin desconectado");
  }
}
