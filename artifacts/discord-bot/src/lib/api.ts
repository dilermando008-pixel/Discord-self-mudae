import { db, usersTable, userBotSettingsTable, userBotStatusTable, userConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export const API_URL = process.env["INTERNAL_API_URL"] ?? "http://localhost:8080";

// ── Auth interna (usa credenciais do Ban para chamar a API) ──────────────────
let cachedToken: string | null = null;

export async function getApiToken(): Promise<string> {
  if (cachedToken) return cachedToken;
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Ban", password: "Ban123" }),
  });
  if (!res.ok) throw new Error("Falha ao autenticar na API interna");
  const data = await res.json() as { token: string };
  cachedToken = data.token;
  return cachedToken;
}

function authHeader(token: string) {
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

// ── DB direto (mais confiável que HTTP interno) ──────────────────────────────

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

// ── Toggle bot via API HTTP (garante que o bot em memória seja atualizado) ───
export async function toggleBot(username: string, bot: string, enable: boolean) {
  // Mapa de bot name → coluna no DB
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

  // Notifica o api-server para atualizar o loop em memória (melhor esforço)
  try {
    const token = await getApiToken();
    await fetch(`${API_URL}/api/bots/toggle`, {
      method: "POST",
      headers: authHeader(token),
      body: JSON.stringify({ username, bot, enable }),
    });
  } catch {
    // Ignora se o api-server não estiver disponível — DB já foi atualizado
  }
}

export async function saveConfig(username: string, key: string, value: string) {
  const token = await getApiToken();
  const res = await fetch(`${API_URL}/api/bots/settings`, {
    method: "POST",
    headers: authHeader(token),
    body: JSON.stringify({ username, [key]: value }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Save config falhou: ${err}`);
  }
  return res.json();
}

export async function saveToken(username: string, discordToken: string) {
  const existing = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, username));
  if (existing.length) {
    await db.update(userConfigsTable).set({ userKey: discordToken }).where(eq(userConfigsTable.username, username));
  } else {
    await db.insert(userConfigsTable).values({ username, userKey: discordToken });
  }
}
