import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  ModalActionRowComponentBuilder,
  ApplicationIntegrationType,
  InteractionContextType,
} from "discord.js";
import { createUser, getUser } from "../lib/api";

export const treeCommand = new SlashCommandBuilder()
  .setName("tree")
  .setDescription("Cria um novo perfil de alt (conta selfbot)")
  .setIntegrationTypes(ApplicationIntegrationType.UserInstall, ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .addStringOption((o) =>
    o.setName("nome").setDescription("Nome do perfil (ex: bandidottz3)").setRequired(true)
  )
  .addStringOption((o) =>
    o.setName("token").setDescription("Token Discord da conta selfbot").setRequired(true)
  );

export async function treeHandler(interaction: ChatInputCommandInteraction) {
  // Só o Ban pode criar perfis
  if (!isAuthorized(interaction.user.id)) {
    await interaction.reply({ content: "❌ Apenas o dono do sistema pode criar perfis.", ephemeral: true });
    return;
  }

  const nome = interaction.options.getString("nome", true).trim();
  const token = interaction.options.getString("token", true).trim();

  await interaction.deferReply({ ephemeral: true });

  try {
    // Verifica se já existe
    const existing = await getUser(nome);
    if (existing) {
      await interaction.editReply({ content: `⚠️ Perfil \`${nome}\` já existe.` });
      return;
    }

    // Cria conta no DB
    await createUser(nome, "");

    // Salva o token Discord da alt via API
    const { saveToken } = await import("../lib/api");
    await saveToken(nome, token);

    const embed = new EmbedBuilder()
      .setColor(0x00d166)
      .setTitle("✅ Perfil Criado")
      .addFields(
        { name: "Nome", value: `\`${nome}\``, inline: true },
        { name: "Token", value: `\`${token.slice(0, 20)}…\``, inline: true },
        { name: "Próximo passo", value: "Use `/system` para configurar canais, kakera e ligar os bots." }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  } catch (e: any) {
    await interaction.editReply({ content: `❌ Erro: ${e?.message}` });
  }
}

// ── Autorização: só o usuário Ban (dono) pode usar ───────────────────────────
// O ID do dono é definido via env var OWNER_DISCORD_ID ou aceita todos (modo dev)
function isAuthorized(userId: string): boolean {
  const ownerId = process.env["OWNER_DISCORD_ID"];
  if (!ownerId) return true; // modo dev: qualquer um
  return userId === ownerId;
}
