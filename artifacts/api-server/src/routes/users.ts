import { Router } from "express";
import { users, getSessionUser } from "./auth";

const router = Router();

router.get("/users", (req, res) => {
  const caller = getSessionUser(req);
  if (!caller || !caller.isAdmin) {
    return res.status(403).json({ error: "Apenas admins podem listar contas" });
  }

  const list = Array.from(users.values()).map(u => ({
    username: u.username,
    isAdmin: u.isAdmin,
    createdAt: u.createdAt,
  }));

  return res.json({ users: list });
});

router.post("/users", (req, res) => {
  const caller = getSessionUser(req);
  if (!caller || !caller.isAdmin) {
    return res.status(403).json({ error: "Apenas admins podem criar contas" });
  }

  const { username, password, isAdmin } = req.body as {
    username: string;
    password: string;
    isAdmin?: boolean;
  };

  if (!username || !password) {
    return res.status(400).json({ error: "Usuário e senha são obrigatórios" });
  }

  if (users.has(username)) {
    return res.status(400).json({ error: `Usuário '${username}' já existe` });
  }

  const newUser = {
    username,
    password,
    isAdmin: isAdmin ?? false,
    createdAt: new Date().toISOString(),
  };

  users.set(username, newUser);
  console.log(`[Auth] Nova conta criada: ${username}`);

  return res.json({
    username: newUser.username,
    isAdmin: newUser.isAdmin,
    createdAt: newUser.createdAt,
  });
});

router.delete("/users/:username", (req, res) => {
  const caller = getSessionUser(req);
  if (!caller || !caller.isAdmin) {
    return res.status(403).json({ error: "Apenas admins podem excluir contas" });
  }

  const { username } = req.params as { username: string };

  if (username === "Ban") {
    return res.status(400).json({ error: "Não é possível excluir a conta principal" });
  }

  if (!users.has(username)) {
    return res.status(404).json({ error: `Usuário '${username}' não encontrado` });
  }

  users.delete(username);
  console.log(`[Auth] Conta excluída: ${username}`);

  return res.json({ message: `Conta '${username}' excluída com sucesso` });
});

export default router;
