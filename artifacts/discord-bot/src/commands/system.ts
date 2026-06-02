import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ModalSubmitInteraction,
  ButtonInteraction,
  ComponentType,
  ModalActionRowComponentBuilder,
  StringSelectMenuOptionBuilder,
  ApplicationIntegrationType,
  InteractionContextType,
} from "discord.js";
import { getAllUsers, getSettings, getStatus, saveSettings, toggleBot, setPassword } from "../lib/api";

export const systemCommand = new SlashCommandBuilder()
  .setName("system")
  .setDescription("Controla e configura os bots (canais, kakera, ligar/desligar)")
  .setIntegrationTypes(ApplicationIntegrationType.UserInstall, ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel);

// ── Estado em memória por interação (ephemeral, não persistido) ──────────────
const sessionProfile = new Map<string, string>(); // userId → username selecionado

// ── Handler principal ─────────────────────────────────────────────────────────
export async function systemHandler(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const users = await getAllUsers();
  const alts = users;

  if (!alts.length) {
    await interaction.editReply({
      content: "⚠️ Nenhum perfil cadastrado. Use `/tree` para criar um.",
    });
    return;
  }

  const select = new StringSelectMenuBuilder()
    .setCustomId("system:select_profile")
    .setPlaceholder("Selecione um perfil...")
    .addOptions(
      alts.map((u) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(u.username)
          .setValue(u.username)
          .setDescription(u.enabled ? "✅ Ativo" : "⛔ Desativado")
      )
    );

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);

  await interaction.editReply({
    content: "**Sistema de Controle** — Selecione um perfil:",
    components: [row],
  });
}

// ── Handler de componentes (select menus + botões) ────────────────────────────
export async function componentHandler(
  interaction: StringSelectMenuInteraction | ButtonInteraction
) {
  const userId = interaction.user.id;

  // ── Selecionou perfil ──────────────────────────────────────────────────────
  if (
    interaction.isStringSelectMenu() &&
    interaction.customId === "system:select_profile"
  ) {
    const username = interaction.values[0];
    sessionProfile.set(userId, username);
    await interaction.update(await buildProfilePanel(username));
    return;
  }

  // ── Botões de ação ─────────────────────────────────────────────────────────
  if (interaction.isButton()) {
    const [, action, ...rest] = interaction.customId.split(":");
    const username = rest.join(":") || sessionProfile.get(userId) || "";

    if (!username) {
      await interaction.reply({ content: "❌ Sessão expirada. Use `/system` novamente.", ephemeral: true });
      return;
    }

    // Toggle de bot (ligar/desligar)
    // customId: system:toggle:botName:0or1:username
    if (action === "toggle") {
      const [bot, stateStr, ...usernameParts] = rest;
      const toggleUsername = usernameParts.join(":") || username;
      const enable = stateStr === "1";
      await interaction.deferUpdate();
      try {
        await toggleBot(toggleUsername, bot, enable);
      } catch {}
      await interaction.editReply(await buildProfilePanel(toggleUsername));
      return;
    }

    // Abre modal de configuração de canal
    if (action === "set_channel") {
      const botKey = rest[0];
      const modal = buildChannelModal(username, botKey);
      await interaction.showModal(modal);
      return;
    }

    // Abre modal de kakera
    if (action === "set_kakera") {
      const modal = buildKakeraModal(username);
      await interaction.showModal(modal);
      return;
    }

    // Abre modal de wishlist
    if (action === "set_wishlist") {
      const modal = buildWishlistModal(username);
      await interaction.showModal(modal);
      return;
    }

    // Abre modal de giro
    if (action === "set_giro") {
      const modal = buildGiroModal(username);
      await interaction.showModal(modal);
      return;
    }

    // Abre modal de KL
    if (action === "set_kl") {
      const modal = buildKLModal(username);
      await interaction.showModal(modal);
      return;
    }

    // Abre modal de senha
    if (action === "set_password") {
      const modal = buildPasswordModal(username);
      await interaction.showModal(modal);
      return;
    }

    // Voltar para seleção de perfil
    if (action === "back") {
      const users = await getAllUsers();
      const alts = users;
      const select = new StringSelectMenuBuilder()
        .setCustomId("system:select_profile")
        .setPlaceholder("Selecione um perfil...")
        .addOptions(
          alts.map((u) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(u.username)
              .setValue(u.username)
              .setDescription(u.enabled ? "✅ Ativo" : "⛔ Desativado")
          )
        );
      await interaction.update({
        content: "**Sistema de Controle** — Selecione um perfil:",
        components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
        embeds: [],
      });
      return;
    }
  }
}

// ── Handler de modais ─────────────────────────────────────────────────────────
export async function modalHandler(interaction: ModalSubmitInteraction) {
  const [, action, ...rest] = interaction.customId.split(":");
  const username = rest.join(":");

  await interaction.deferUpdate();

  // customId: system:channel:botKey:username  → botKey = rest[0], username = rest[1..]
  // customId: system:giro:username            → username = rest[0..]
  // customId: system:kakera:username          → username = rest[0..]
  const channelUsername = action === "channel" ? rest.slice(1).join(":") : username;

  try {
    if (action === "channel") {
      const botKey = rest[0];
      const channelRaw = interaction.fields.getTextInputValue("channel_id").trim();
      const channelId = channelRaw.replace(/[<#>]/g, "").trim();
      const fieldMap: Record<string, string> = {
        autoGiro: "channelAutoGiro",
        autoClaim: "channelAutoClaim",
        autoReact: "channelAutoReact",
        autoSphere: "channelAutoSphere",
        autoKL: "channelAutoKL",
        autoSoul: "channelAutoSoul",
      };
      const field = fieldMap[botKey];
      if (field) {
        await saveSettings(channelUsername, { [field]: channelId } as any);
      }
    }

    if (action === "kakera") {
      const raw = interaction.fields.getTextInputValue("kakera_types").trim();
      const valid = [
        "kakera", "kakeraP", "kakeraB", "kakeraT", "kakeraG",
        "kakeraY", "kakeraO", "kakeraR", "kakeraW", "kakeraL", "kakeraC",
      ];
      const types = raw.split(",").map((s) => s.trim()).filter((s) => valid.includes(s));
      await saveSettings(username, { kakeraTypes: types.join(",") });
    }

    if (action === "wishlist") {
      const wl = interaction.fields.getTextInputValue("wishlist").trim();
      await saveSettings(username, { wishlist: wl });
    }

    if (action === "giro") {
      const cmd = interaction.fields.getTextInputValue("giro_command").trim();
      const intervalRaw = interaction.fields.getTextInputValue("giro_interval").trim();
      const channel = interaction.fields.getTextInputValue("giro_channel").trim().replace(/[<#>]/g, "");
      const interval = parseInt(intervalRaw) * 1000 || 40000;
      const configs = [{ channelId: channel, command: cmd, interval }];
      await saveSettings(username, {
        giroCommand: cmd,
        giroInterval: interval,
        giroChannelConfigs: JSON.stringify(configs),
        channelAutoGiro: channel,
      });
    }

    if (action === "kl") {
      const channel = interaction.fields.getTextInputValue("kl_channel").trim().replace(/[<#>]/g, "");
      const numberRaw = interaction.fields.getTextInputValue("kl_number").trim();
      const intervalRaw = interaction.fields.getTextInputValue("kl_interval").trim();
      await saveSettings(username, {
        channelAutoKL: channel,
        klNumber: parseInt(numberRaw) || 12000,
        klInterval: parseInt(intervalRaw) * 1000 || 65000,
      });
    }

    if (action === "password") {
      const pw = interaction.fields.getTextInputValue("new_password").trim();
      await setPassword(username, pw);
    }
  } catch (e: any) {
    console.error("[Modal] Erro:", e?.message);
  }

  const panelUsername = action === "channel" ? channelUsername : username;
  await interaction.editReply(await buildProfilePanel(panelUsername));
}

// ── Constrói o painel de um perfil ───────────────────────────────────────────
async function buildProfilePanel(username: string) {
  const [settings, status] = await Promise.all([
    getSettings(username),
    getStatus(username),
  ]);

  const s = settings ?? {
    channelAutoGiro: "", channelAutoClaim: "", channelAutoReact: "", channelAutoKL: "",
    channelAutoSphere: "", channelAutoSoul: "", giroCommand: "$wa", giroInterval: 40000,
    klInterval: 65000, klNumber: 12000, kakeraTypes: "", wishlist: "", giroChannelConfigs: "[]",
  };
  const st = status ?? {
    autoGiro: false, autoClaim: false, autoReact: false,
    autoKL: false, autoSphere: false, autoSoul: false,
  };

  const on = "🟢";
  const off = "🔴";

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`⚙️ Perfil: ${username}`)
    .addFields(
      {
        name: "Automações",
        value: [
          `${st.autoGiro ? on : off} **Auto Giro**   ${st.autoClaim ? on : off} **Auto Claim**`,
          `${st.autoReact ? on : off} **Auto React**  ${st.autoSphere ? on : off} **Auto Sphere**`,
          `${st.autoKL ? on : off} **Auto KL**     ${st.autoSoul ? on : off} **Auto Soul**`,
        ].join("\n"),
        inline: false,
      },
      {
        name: "Canais",
        value: [
          `Giro: \`${s.channelAutoGiro || "—"}\``,
          `Claim: \`${s.channelAutoClaim || "—"}\``,
          `React: \`${s.channelAutoReact || "—"}\``,
          `KL: \`${s.channelAutoKL || "—"}\``,
        ].join("\n"),
        inline: true,
      },
      {
        name: "Configurações",
        value: [
          `Kakera: \`${s.kakeraTypes || "todos"}\``,
          `Cmd Giro: \`${s.giroCommand}\``,
          `Intervalo Giro: \`${Math.round(s.giroInterval / 1000)}s\``,
          `KL Número: \`${s.klNumber}\``,
        ].join("\n"),
        inline: true,
      },
      {
        name: "Wishlist",
        value: s.wishlist ? `\`\`\`${s.wishlist.slice(0, 200)}${s.wishlist.length > 200 ? "…" : ""}\`\`\`` : "*vazia*",
        inline: false,
      }
    )
    .setTimestamp();

  // Linha 1: Toggles de giro e claim
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`system:toggle:autoGiro:${st.autoGiro ? "0" : "1"}:${username}`)
      .setLabel(st.autoGiro ? "Desligar Giro" : "Ligar Giro")
      .setStyle(st.autoGiro ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`system:toggle:autoClaim:${st.autoClaim ? "0" : "1"}:${username}`)
      .setLabel(st.autoClaim ? "Desligar Claim" : "Ligar Claim")
      .setStyle(st.autoClaim ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`system:toggle:autoReact:${st.autoReact ? "0" : "1"}:${username}`)
      .setLabel(st.autoReact ? "Desligar React" : "Ligar React")
      .setStyle(st.autoReact ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`system:toggle:autoKL:${st.autoKL ? "0" : "1"}:${username}`)
      .setLabel(st.autoKL ? "Desligar KL" : "Ligar KL")
      .setStyle(st.autoKL ? ButtonStyle.Danger : ButtonStyle.Success),
  );

  // Linha 2: Toggles sphere e soul
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`system:toggle:autoSphere:${st.autoSphere ? "0" : "1"}:${username}`)
      .setLabel(st.autoSphere ? "Desligar Sphere" : "Ligar Sphere")
      .setStyle(st.autoSphere ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`system:toggle:autoSoul:${st.autoSoul ? "0" : "1"}:${username}`)
      .setLabel(st.autoSoul ? "Desligar Soul" : "Ligar Soul")
      .setStyle(st.autoSoul ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`system:set_kakera:${username}`)
      .setLabel("🎯 Kakera")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`system:set_wishlist:${username}`)
      .setLabel("📋 Wishlist")
      .setStyle(ButtonStyle.Primary),
  );

  // Linha 3: Configurar canais e intervalos
  const row3 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`system:set_giro:${username}`)
      .setLabel("⚙️ Config Giro")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`system:set_kl:${username}`)
      .setLabel("⚙️ Config KL")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`system:set_channel:autoReact:${username}`)
      .setLabel("📡 Canal React")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`system:set_channel:autoClaim:${username}`)
      .setLabel("📡 Canal Claim")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`system:set_password:${username}`)
      .setLabel("🔑 Senha")
      .setStyle(ButtonStyle.Secondary),
  );

  // Linha 4: Navegação
  const row4 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`system:back:`)
      .setLabel("◀ Voltar")
      .setStyle(ButtonStyle.Secondary),
  );

  return {
    content: "",
    embeds: [embed],
    components: [row1, row2, row3, row4],
  };
}

// ── Modais ───────────────────────────────────────────────────────────────────
function buildChannelModal(username: string, botKey: string): ModalBuilder {
  const labelMap: Record<string, string> = {
    autoGiro: "Auto Giro", autoClaim: "Auto Claim",
    autoReact: "Auto React", autoSphere: "Auto Sphere",
    autoKL: "Auto KL", autoSoul: "Auto Soul",
  };
  return new ModalBuilder()
    .setCustomId(`system:channel:${botKey}:${username}`)
    .setTitle(`Canal — ${labelMap[botKey] ?? botKey}`)
    .addComponents(
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("channel_id")
          .setLabel("ID do canal (ou #menção)")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("ex: 1479999656153845832")
          .setRequired(true)
      )
    );
}

function buildKakeraModal(username: string): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`system:kakera:${username}`)
    .setTitle("Tipos de Kakera")
    .addComponents(
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("kakera_types")
          .setLabel("Tipos separados por vírgula")
          .setStyle(TextInputStyle.Paragraph)
          .setPlaceholder("kakera,kakeraP,kakeraB,kakeraT,kakeraG,kakeraY,kakeraO,kakeraR,kakeraW,kakeraL,kakeraC")
          .setValue("kakeraY,kakeraO,kakeraR,kakeraW")
          .setRequired(true)
      )
    );
}

function buildWishlistModal(username: string): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`system:wishlist:${username}`)
    .setTitle("Wishlist de Personagens")
    .addComponents(
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("wishlist")
          .setLabel("Nomes por linha (1 por linha)")
          .setStyle(TextInputStyle.Paragraph)
          .setPlaceholder("Nami, $Mai Sakurajima, $2B")
          .setRequired(false)
      )
    );
}

function buildGiroModal(username: string): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`system:giro:${username}`)
    .setTitle("Configurar Auto Giro")
    .addComponents(
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("giro_channel")
          .setLabel("ID do canal do giro")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("ex: 1479999656153845832")
          .setRequired(true)
      ),
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("giro_command")
          .setLabel("Comando de giro")
          .setStyle(TextInputStyle.Short)
          .setValue("$wa")
          .setRequired(true)
      ),
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("giro_interval")
          .setLabel("Intervalo em segundos (ex: 40)")
          .setStyle(TextInputStyle.Short)
          .setValue("40")
          .setRequired(true)
      )
    );
}

function buildKLModal(username: string): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`system:kl:${username}`)
    .setTitle("Configurar Auto KL")
    .addComponents(
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("kl_channel")
          .setLabel("ID do canal do KL")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("ex: 1479999656153845832")
          .setRequired(true)
      ),
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("kl_number")
          .setLabel("Número ($kl <número>)")
          .setStyle(TextInputStyle.Short)
          .setValue("12000")
          .setRequired(true)
      ),
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("kl_interval")
          .setLabel("Intervalo em segundos (ex: 65)")
          .setStyle(TextInputStyle.Short)
          .setValue("65")
          .setRequired(true)
      )
    );
}

function buildPasswordModal(username: string): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`system:password:${username}`)
    .setTitle("Alterar Senha do Dashboard")
    .addComponents(
      new ActionRowBuilder<ModalActionRowComponentBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("new_password")
          .setLabel("Nova senha (deixe vazio para remover)")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
      )
    );
}
