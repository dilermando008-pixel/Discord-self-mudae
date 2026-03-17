import { Router, Request } from "express";
import { createHmac } from "crypto";

const router = Router();

const SECRET = process.env["TOKEN_SECRET"] || "mudae-dashboard-secret-2026";

export interface User {
  username: string;
  password: string;
  isAdmin: boolean;
  createdAt: string;
}

export const users = new Map<string, User>([
  ["Ban", {
    username: "Ban",
    password: "Ban123",
    isAdmin: true,
    createdAt: new Date().toISOString(),
  }]
]);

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

export function getSessionUser(req: Request): User | null {
  const raw = req.headers["authorization"]?.replace("Bearer ", "");
  if (!raw) return null;
  const username = verifyToken(raw);
  if (!username) return null;
  return users.get(username) || null;
}

router.post("/auth/login", (req, res) => {
  const { username, password } = req.body as { username: string; password: string };

  const user = users.get(username);
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "Usuário ou senha incorretos" });
  }

  const token = signToken(username);

  return res.json({
    success: true,
    message: "Login realizado com sucesso",
    token,
    username: user.username,
    isAdmin: user.isAdmin,
  });
});

router.post("/auth/logout", (_req, res) => {
  return res.json({ message: "Logout realizado" });
});

router.get("/auth/me", (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  return res.json({ username: user.username, isAdmin: user.isAdmin });
});

export default router;
