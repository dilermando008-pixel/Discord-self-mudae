import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ApplicationIntegrationType,
  InteractionContextType,
} from "discord.js";
import { createUser, getUser, saveToken } from "../lib/api";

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
  )
  .addStringOption((o) =>
    o.setName("senha").setDescription("Senha para login no dashboard (deixe vazio para sem senha)").setRequired(false)
  );

export async function treeHandler(interaction: ChatInputCommandInteraction) {
  if (!isAuthorized(interaction.user.id)) {
    await interaction.reply({ content: "❌ Apenas o dono do sistema pode criar perfis.", ephemeral: true });
    return;
  }

  const nome = interaction.options.getString("nome", true).trim();
  const token = interaction.options.getString("token", true).trim();
  const senha = interaction.options.getString("senha")?.trim() ?? "";

  await interaction.deferReply({ ephemeral: true });

  // 1. Valida o token contra a API do Discord
  try {
    const res = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: token, "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) {
      await interaction.editReply({ content: "❌ Token inválido — a conta Discord não foi reconhecida." });
      return;
    }
    const me = await res.json() as { username?: string; id?: string };
    if (!me.id) {
      await interaction.editReply({ content: "❌ Token inválido — não foi possível identificar a conta." });
      return;
    }

    // 2. Verifica se perfil já existe
    const existing = await getUser(nome);
    if (existing) {
      await interaction.editReply({ content: `⚠️ Perfil \`${nome}\` já existe.` });
      return;
    }

    // 3. Cria conta e salva token
    await createUser(nome, senha);
    await saveToken(nome, token);

    const embed = new EmbedBuilder()
      .setColor(0x00d166)
      .setTitle("✅ Perfil Criado")
      .addFields(
        { name: "Nome", value: `\`${nome}\``, inline: true },
        { name: "Conta Discord", value: `\`${me.username ?? "?"}\``, inline: true },
        { name: "Próximo passo", value: "Use `/system` para configurar canais e ligar os bots." }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  } catch (e: any) {
    await interaction.editReply({ content: `❌ Erro: ${e?.message}` });
  }
}

function isAuthorized(userId: string): boolean {
  const ownerId = process.env["OWNER_DISCORD_ID"];
  if (!ownerId) return true;
  return userId === ownerId;
}
