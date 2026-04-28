import { Router } from "express";
import { getSessionUser } from "./auth";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getActivitiesForGuild, type ActivityType } from "../lib/activityLog";

const router = Router();

router.get("/viewer/activity", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Não autenticado" });

  const rows = await db.select().from(usersTable).where(eq(usersTable.username, user.username));
  const dbUser = rows[0];
  if (!dbUser?.isViewer) return res.status(403).json({ error: "Acesso negado" });
  if (!dbUser.viewerGuildId) return res.status(400).json({ error: "Nenhum servidor configurado para esta conta" });

  const rawTypes = (req.query["types"] as string | undefined) ?? "";
  const types: ActivityType[] = rawTypes
    ? (rawTypes.split(",").map((t) => t.trim()).filter(Boolean) as ActivityType[])
    : [];

  const activities = getActivitiesForGuild(dbUser.viewerGuildId, types.length > 0 ? types : undefined);

  return res.json({ guildId: dbUser.viewerGuildId, activities });
});

export default router;
