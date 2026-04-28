import { Router } from "express";
import { getSessionUser } from "./auth";
import { db, usersTable, userConfigsTable, userBotSettingsTable, userBotStatusTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/users", async (req, res) => {
  const caller = await getSessionUser(req);
  if (!caller || !caller.isAdmin) {
    return res.status(403).json({ error: "Apenas admins podem listar contas" });
  }
  const list = await db.select({
    username: usersTable.username,
    isAdmin: usersTable.isAdmin,
    isViewer: usersTable.isViewer,
    viewerGuildId: usersTable.viewerGuildId,
    enabled: usersTable.enabled,
    createdAt: usersTable.createdAt,
  }).from(usersTable);
  return res.json({ users: list.map(u => ({ ...u, createdAt: u.createdAt.toISOString() })) });
});

router.post("/users", async (req, res) => {
  const caller = await getSessionUser(req);
  if (!caller || !caller.isAdmin) {
    return res.status(403).json({ error: "Apenas admins podem criar contas" });
  }

  const { username, password, isAdmin, isViewer, viewerGuildId } = req.body as { username: string; password?: string; isAdmin?: boolean; isViewer?: boolean; viewerGuildId?: string };

  if (!username) {
    return res.status(400).json({ error: "Nome de usuário é obrigatório" });
  }

  if (isViewer && !viewerGuildId) {
    return res.status(400).json({ error: "Conta viewer requer o ID do servidor" });
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (existing.length) {
    return res.status(400).json({ error: `Usuário '${username}' já existe` });
  }

  const [newUser] = await db.insert(usersTable).values({
    username,
    password: password || "",
    isAdmin: isViewer ? false : (isAdmin ?? false),
    isViewer: isViewer ?? false,
    viewerGuildId: viewerGuildId ?? "",
  }).returning();

  if (!isViewer) {
    await db.insert(userConfigsTable).values({ username, userKey: "" });
    await db.insert(userBotSettingsTable).values({ username });
    await db.insert(userBotStatusTable).values({ username });
  }

  console.log(`[Auth] Nova conta criada: ${username} (${isViewer ? "viewer" : isAdmin ? "admin" : "user"})`);

  return res.json({ username: newUser.username, isAdmin: newUser.isAdmin, isViewer: newUser.isViewer, viewerGuildId: newUser.viewerGuildId, createdAt: newUser.createdAt.toISOString() });
});

router.delete("/users/:username", async (req, res) => {
  const caller = await getSessionUser(req);
  if (!caller || !caller.isAdmin) {
    return res.status(403).json({ error: "Apenas admins podem excluir contas" });
  }

  const { username } = req.params as { username: string };

  if (username === "Ban") {
    return res.status(400).json({ error: "Não é possível excluir a conta principal" });
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!existing.length) {
    return res.status(404).json({ error: `Usuário '${username}' não encontrado` });
  }

  await db.delete(usersTable).where(eq(usersTable.username, username));
  console.log(`[Auth] Conta excluída: ${username}`);

  return res.json({ message: `Conta '${username}' excluída com sucesso` });
});

export default router;
