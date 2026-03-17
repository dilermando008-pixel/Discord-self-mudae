import { Router } from "express";
import { getSessionUser } from "./auth";

const router = Router();

const userConfig = new Map<string, { userKey: string }>();

function getUserConfig(username: string) {
  if (!userConfig.has(username)) {
    userConfig.set(username, { userKey: process.env["USER_KEY"] || "" });
  }
  return userConfig.get(username)!;
}

export function getDiscordToken(username: string): string {
  return getUserConfig(username).userKey;
}

router.get("/config", (req, res) => {
  const user = getSessionUser(req);
  const username = user?.username || "guest";
  return res.json(getUserConfig(username));
});

router.put("/config", (req, res) => {
  const user = getSessionUser(req);
  const username = user?.username || "guest";
  const { userKey } = req.body as { userKey?: string };
  const cfg = getUserConfig(username);
  if (userKey !== undefined) cfg.userKey = userKey;
  userConfig.set(username, cfg);
  console.log(`[Config] ${username}: token atualizado`);
  return res.json(cfg);
});

export default router;
