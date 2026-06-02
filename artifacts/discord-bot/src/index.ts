import { Client, GatewayIntentBits, REST, Routes, Collection } from "discord.js";
import { treeCommand, treeHandler } from "./commands/tree";
import { systemCommand, systemHandler } from "./commands/system";

const TOKEN = process.env["DISCORD_BOT_TOKEN"];
if (!TOKEN) throw new Error("DISCORD_BOT_TOKEN não definido");

const CLIENT_ID = process.env["DISCORD_BOT_CLIENT_ID"] ?? "";

export const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// Registra slash commands globalmente ou no guild se CLIENT_ID disponível
async function registerCommands() {
  const commands = [treeCommand.toJSON(), systemCommand.toJSON()];
  const rest = new REST().setToken(TOKEN!);
  try {
    if (CLIENT_ID) {
      await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
      console.log("[Bot] Slash commands registrados globalmente");
    } else {
      // Tenta extrair client ID do token
      const id = Buffer.from(TOKEN!.split(".")[0], "base64").toString("utf8");
      await rest.put(Routes.applicationCommands(id), { body: commands });
      console.log("[Bot] Slash commands registrados (id extraído do token)");
    }
  } catch (e: any) {
    console.error("[Bot] Erro ao registrar comandos:", e?.message);
  }
}

client.once("ready", async () => {
  console.log(`[Bot] Online como ${client.user?.tag}`);
  await registerCommands();
});

client.on("interactionCreate", async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "tree") await treeHandler(interaction);
      else if (interaction.commandName === "system") await systemHandler(interaction);
    } else if (interaction.isModalSubmit()) {
      const { modalHandler } = await import("./commands/system");
      await modalHandler(interaction);
    } else if (interaction.isStringSelectMenu() || interaction.isButton()) {
      const { componentHandler } = await import("./commands/system");
      await componentHandler(interaction);
    }
  } catch (e: any) {
    console.error("[Bot] Erro no handler:", e?.message, "\n", e?.stack);
  }
});

client.login(TOKEN);
