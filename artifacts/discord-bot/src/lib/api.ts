import { db, usersTable, userBotSettingsTable, userBotStatusTable, userConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

// ── DB direto: leituras ──────────────────────────────────────────────────────

export async function getUser(username: string) {
  const rows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  return rows[0] ?? null;
}

export async function getAllUsers() {
  return db.select({
    username: usersTable.username,
    isAdmin: usersTable.isAdmin,
    enabled: usersTable.enabled,
  }).from(usersTable);
}

export async function createUser(username: string, password: string) {
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (existing.length) throw new Error(`Usuário '${username}' já existe`);
  const [u] = await db.insert(usersTable).values({ username, password }).returning();
  await db.insert(userConfigsTable).values({ username, userKey: "" });
  await db.insert(userBotSettingsTable).values({ username });
  await db.insert(userBotStatusTable).values({ username });
  return u;
}

export async function getSettings(username: string) {
  const rows = await db.select().from(userBotSettingsTable).where(eq(userBotSettingsTable.username, username));
  return rows[0] ?? null;
}

export async function getStatus(username: string) {
  const rows = await db.select().from(userBotStatusTable).where(eq(userBotStatusTable.username, username));
  return rows[0] ?? null;
}

export async function saveSettings(username: string, patch: Partial<typeof userBotSettingsTable.$inferInsert>) {
  await db.update(userBotSettingsTable).set(patch).where(eq(userBotSettingsTable.username, username));
}

// ── Toggle: escreve direto no DB — o api-server lê via polling a cada 5s ────
export async function toggleBot(username: string, bot: string, enable: boolean) {
  const colMap: Record<string, keyof typeof userBotStatusTable.$inferInsert> = {
    autoGiro: "autoGiro",
    autoClaim: "autoClaim",
    autoKL: "autoKL",
    autoReact: "autoReact",
    autoSphere: "autoSphere",
    autoSoul: "autoSoul",
  };
  const col = colMap[bot];
  if (!col) throw new Error(`Bot desconhecido: ${bot}`);
  await db.update(userBotStatusTable).set({ [col]: enable }).where(eq(userBotStatusTable.username, username));
}

// ── Altera senha do dashboard ────────────────────────────────────────────────
export async function setPassword(username: string, password: string) {
  await db.update(usersTable).set({ password }).where(eq(usersTable.username, username));
}

// ── Salva token selfbot ──────────────────────────────────────────────────────
export async function saveToken(username: string, discordToken: string) {
  const existing = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, username));
  if (existing.length) {
    await db.update(userConfigsTable).set({ userKey: discordToken }).where(eq(userConfigsTable.username, username));
  } else {
    await db.insert(userConfigsTable).values({ username, userKey: discordToken });
  }
}
