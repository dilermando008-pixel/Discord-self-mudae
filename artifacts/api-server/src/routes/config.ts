import { Router } from "express";
import { getSessionUser } from "./auth";
import { db, userConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

let onTokenChanged: (() => Promise<void>) | null = null;
export function setTokenChangedCallback(cb: () => Promise<void>) {
  onTokenChanged = cb;
}

function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 8) return "•".repeat(token.length);
  return token.slice(0, 4) + "•".repeat(Math.min(token.length - 8, 20)) + token.slice(-4);
}

export async function getDiscordToken(username: string): Promise<string> {
  const rows = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, username));
  return rows[0]?.userKey ?? "";
}

async function ensureConfig(username: string) {
  const existing = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, username));
  if (!existing.length) {
    await db.insert(userConfigsTable).values({ username, userKey: "" });
  }
}

router.get("/config", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  await ensureConfig(user.username);
  const rows = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, user.username));
  const token = rows[0]?.userKey ?? "";
  return res.json({ userKey: "", hasToken: token.length > 0 });
});

router.put("/config", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const { userKey } = req.body as { userKey?: string };
  await ensureConfig(user.username);
  if (userKey && userKey.trim().length > 0) {
    await db.update(userConfigsTable)
      .set({ userKey: userKey.trim() })
      .where(eq(userConfigsTable.username, user.username));
    console.log(`[Config] ${user.username}: token atualizado`);
    if (user.isAdmin && onTokenChanged) {
      onTokenChanged().catch((e) => console.error("[Config] Erro ao reiniciar bot admin:", e?.message));
    }
    return res.json({ userKey: "", hasToken: true });
  }
  const rows = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, user.username));
  const existing = rows[0]?.userKey ?? "";
  return res.json({ userKey: "", hasToken: existing.length > 0 });
});

const VALID_THEMES = ["kirito", "asuna", "sinon", "alice", "yuuki", "eugeo", "arisu", "delta", "maomao", "aqua", "rimuru", "itsuki"] as const;

router.get("/theme", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  await ensureConfig(user.username);
  const rows = await db.select().from(userConfigsTable).where(eq(userConfigsTable.username, user.username));
  return res.json({ theme: rows[0]?.theme ?? "kirito" });
});

router.patch("/theme", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  const { theme } = req.body as { theme?: string };
  if (!theme || !VALID_THEMES.includes(theme as any)) {
    return res.status(400).json({ error: "Tema inválido" });
  }
  await ensureConfig(user.username);
  await db.update(userConfigsTable)
    .set({ theme })
    .where(eq(userConfigsTable.username, user.username));
  console.log(`[Theme] ${user.username}: tema atualizado para ${theme}`);
  return res.json({ theme });
});

export default router;
