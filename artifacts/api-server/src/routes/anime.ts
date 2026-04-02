import { Router } from "express";
import { getSessionUser } from "./auth";

const router = Router();

const JIKAN = "https://api.jikan.moe/v4";
const CONSUMET_HOSTS = [
  "https://consumet-api-two-phi.vercel.app",
  "https://api.consumet.org",
];

async function consumetFetch(path: string): Promise<any> {
  for (const host of CONSUMET_HOSTS) {
    try {
      const res = await fetch(`${host}${path}`, { signal: AbortSignal.timeout(8000) });
      if (res.ok) return res.json();
    } catch {}
  }
  throw new Error("Consumet unavailable");
}

async function jikanFetch(path: string): Promise<any> {
  const res = await fetch(`${JIKAN}${path}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("Jikan error");
  return res.json();
}

router.get("/api/anime/search", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { q = "", type = "gogoanime", dub = "false" } = req.query as any;
  try {
    if (type === "jikan") {
      const data = await jikanFetch(`/anime?q=${encodeURIComponent(q)}&sfw=true&limit=20`);
      return res.json(data);
    }
    const query = dub === "true" ? `${q} dub` : q;
    const data = await consumetFetch(`/anime/gogoanime/${encodeURIComponent(query)}`);
    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/api/anime/trending", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { filter = "airing" } = req.query as any;
  try {
    const data = await jikanFetch(`/top/anime?type=tv&filter=${filter}&limit=20`);
    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/api/anime/seasonal", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  try {
    const data = await jikanFetch("/seasons/now?limit=20");
    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/api/anime/info/:id", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { id } = req.params;
  try {
    const data = await consumetFetch(`/anime/gogoanime/info/${encodeURIComponent(id)}`);
    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/api/anime/watch", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { episodeId } = req.query as any;
  if (!episodeId) return res.status(400).json({ error: "episodeId required" });

  try {
    const data = await consumetFetch(`/anime/gogoanime/watch/${encodeURIComponent(episodeId)}`);
    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/api/anime/jikan/:id", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { id } = req.params;
  try {
    const [detail, episodes] = await Promise.all([
      jikanFetch(`/anime/${id}`),
      jikanFetch(`/anime/${id}/episodes?page=1`),
    ]);
    return res.json({ detail, episodes });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/api/anime/genres", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { genre = "1", page = "1" } = req.query as any;
  try {
    const data = await jikanFetch(`/anime?genres=${genre}&order_by=popularity&page=${page}&limit=20`);
    return res.json(data);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

export default router;
