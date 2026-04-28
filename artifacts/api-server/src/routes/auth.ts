import { Router, Request } from "express";
import { createHmac } from "crypto";
import { db, usersTable, userConfigsTable, userBotSettingsTable, userBotStatusTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

const SECRET = process.env["TOKEN_SECRET"] || "mudae-dashboard-secret-2026";

export interface User {
  username: string;
  password: string;
  isAdmin: boolean;
  createdAt: string;
}

async function ensureDefaultAdmin() {
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, "Ban"));
  if (existing.length === 0) {
    await db.insert(usersTable).values({ username: "Ban", password: "Ban123", isAdmin: true });
    await db.insert(userConfigsTable).values({ username: "Ban", userKey: "" });
    await db.insert(userBotSettingsTable).values({ username: "Ban" });
    await db.insert(userBotStatusTable).values({ username: "Ban" });
    console.log("[Auth] Admin padrão 'Ban' criado no banco.");
  }
}

ensureDefaultAdmin().catch(console.error);

function signToken(username: string): string {
  const payload = Buffer.from(username).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expected = createHmac("sha256", SECRET).update(payload).digest("base64url");
    if (sig !== expected) return null;
    return Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

export async function getSessionUser(req: Request): Promise<User | null> {
  const raw = req.headers["authorization"]?.replace("Bearer ", "");
  if (!raw) return null;
  const username = verifyToken(raw);
  if (!username) return null;
  const rows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  if (!rows.length) return null;
  const u = rows[0];
  return {
    username: u.username,
    password: u.password,
    isAdmin: u.isAdmin,
    createdAt: u.createdAt.toISOString(),
  };
}

router.post("/auth/login", async (req, res) => {
  const { username, password } = req.body as { username: string; password: string };
  const rows = await db.select().from(usersTable).where(eq(usersTable.username, username));
  const user = rows[0];
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "Usuário ou senha incorretos" });
  }
  if (user.enabled === false) {
    return res.status(403).json({ error: "Conta desativada. Entre em contato com o administrador." });
  }
  const token = signToken(user.username);
  return res.json({ success: true, message: "Login realizado com sucesso", token, username: user.username, isAdmin: user.isAdmin, isViewer: user.isViewer, viewerGuildId: user.viewerGuildId });
});

router.post("/auth/logout", (_req, res) => {
  return res.json({ message: "Logout realizado" });
});

router.put("/auth/password", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });

  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword: string };

  if (!newPassword || newPassword.trim() === "") {
    return res.status(400).json({ error: "A nova senha não pode ser vazia" });
  }

  if (user.password !== "" && user.password !== (currentPassword ?? "")) {
    return res.status(400).json({ error: "Senha atual incorreta" });
  }

  await db.update(usersTable).set({ password: newPassword }).where(eq(usersTable.username, user.username));
  console.log(`[Auth] Senha alterada: ${user.username}`);
  return res.json({ message: "Senha alterada com sucesso" });
});

router.get("/auth/me", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  return res.json({ username: user.username, isAdmin: user.isAdmin });
});

export default router;
