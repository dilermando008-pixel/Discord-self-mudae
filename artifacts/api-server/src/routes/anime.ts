import { Router } from "express";
import { getSessionUser } from "./auth";

const router = Router();

const JIKAN = "https://api.jikan.moe/v4";
const ANILIST = "https://graphql.anilist.co";
const ALLANIME = "https://api.allanime.day/api";

async function anilistQuery(query: string, variables: any = {}): Promise<any> {
  const res = await fetch(ANILIST, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error("AniList error");
  const data = await res.json();
  if (data.errors) throw new Error(data.errors[0]?.message ?? "AniList error");
  return data.data;
}

async function jikanFetch(path: string): Promise<any> {
  const res = await fetch(`${JIKAN}${path}`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Jikan error ${res.status}`);
  return res.json();
}

function mediaFragment() {
  return `
    id
    idMal
    title { romaji english native }
    coverImage { large extraLarge }
    bannerImage
    episodes
    status
    averageScore
    meanScore
    popularity
    genres
    season
    seasonYear
    format
    description(asHtml: false)
    studios(isMain: true) { nodes { name } }
    trailer { id site }
    nextAiringEpisode { episode airingAt }
    relations { edges { relationType(version:2) node { id title { romaji } coverImage { large } type format } } }
  `;
}

function mapMedia(m: any) {
  return {
    id: String(m.id),
    malId: m.idMal ?? null,
    title: m.title?.romaji ?? m.title?.english ?? "Unknown",
    titleEn: m.title?.english ?? null,
    titleJp: m.title?.native ?? null,
    image: m.coverImage?.extraLarge ?? m.coverImage?.large ?? "",
    cover: m.bannerImage ?? m.coverImage?.extraLarge ?? "",
    rating: m.averageScore ? m.averageScore / 10 : null,
    episodes: m.episodes ?? null,
    status: m.status ?? null,
    genres: m.genres ?? [],
    season: m.season ?? null,
    year: m.seasonYear ?? null,
    format: m.format ?? null,
    description: m.description ?? null,
    studios: m.studios?.nodes?.map((s: any) => s.name) ?? [],
    trailer: m.trailer ?? null,
    nextEpisode: m.nextAiringEpisode ?? null,
    relations: m.relations?.edges?.map((e: any) => ({
      type: e.relationType,
      id: String(e.node.id),
      title: e.node.title?.romaji,
      image: e.node.coverImage?.large,
      mediaType: e.node.type,
      format: e.node.format,
    })) ?? [],
  };
}

async function allAnimeQuery(gql: string): Promise<any> {
  const res = await fetch(ALLANIME, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Referer": "https://allanime.day" },
    body: JSON.stringify({ query: gql }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error("AllAnime error");
  return res.json();
}

async function findAllAnimeId(malId: number | null, title: string): Promise<string | null> {
  try {
    const data = await allAnimeQuery(
      `{ shows(search: {query: ${JSON.stringify(title)}, allowAdult: false}, limit: 10, page: 1) { edges { _id name malId } } }`
    );
    const edges = data?.data?.shows?.edges ?? [];
    if (malId) {
      const match = edges.find((e: any) => e.malId === String(malId));
      if (match) return match._id;
    }
    return edges[0]?._id ?? null;
  } catch {
    return null;
  }
}

function decodeAllAnimeUrl(encoded: string): string | null {
  if (!encoded.startsWith("--")) return null;
  const hex = encoded.slice(2);
  let result = "";
  for (let i = 0; i < hex.length; i += 2) {
    const byte = parseInt(hex.slice(i, i + 2), 16);
    if (isNaN(byte)) return null;
    result += String.fromCharCode(byte ^ 56);
  }
  if (result.startsWith("/")) return `https://blog.allanime.day${result}`;
  if (result.startsWith("//")) return `https:${result}`;
  return result;
}

async function getAllAnimeSources(showId: string, ep: string, dub: boolean): Promise<{ url: string; name: string; proxy?: boolean }[]> {
  try {
    const tl = dub ? "dub" : "sub";
    const data = await allAnimeQuery(
      `{ episode(showId: ${JSON.stringify(showId)}, episodeString: ${JSON.stringify(ep)}, translationType: ${tl}) { sourceUrls } }`
    );
    const sourceUrls: any[] = data?.data?.episode?.sourceUrls ?? [];
    const results: { url: string; name: string; priority: number; proxy?: boolean }[] = [];

    for (const s of sourceUrls) {
      if (!s.sourceUrl) continue;

      if (s.type === "player" && s.sourceUrl.startsWith("--")) {
        const decoded = decodeAllAnimeUrl(s.sourceUrl);
        if (decoded) {
          results.push({ url: decoded, name: s.sourceName ?? "Direct", priority: s.priority ?? 0, proxy: true });
        }
      } else if (s.type === "iframe" && !s.sourceUrl.startsWith("--")) {
        const url = s.sourceUrl.startsWith("//") ? `https:${s.sourceUrl}` : s.sourceUrl;
        results.push({ url, name: s.sourceName ?? "Server", priority: s.priority ?? 0 });
      }
    }

    return results
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
      .map(({ url, name, proxy }) => ({ url, name, ...(proxy ? { proxy: true } : {}) }));
  } catch {
    return [];
  }
}

router.get("/anime/search", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { q = "", dub = "false" } = req.query as any;
  const isDub = dub === "true";
  try {
    const data = await anilistQuery(
      `query ($search: String, $isAdult: Boolean) {
        Page(page: 1, perPage: 50) {
          media(type: ANIME, search: $search, isAdult: $isAdult, sort: SEARCH_MATCH) {
            ${mediaFragment()}
          }
        }
      }`,
      { search: q, isAdult: false }
    );
    const results = (data?.Page?.media ?? []).map(mapMedia);
    return res.json({ results });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/trending", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { filter = "airing" } = req.query as any;
  const sort = filter === "popular" ? "POPULARITY_DESC" : filter === "score" ? "SCORE_DESC" : "TRENDING_DESC";
  const filterByAiring = filter === "airing";
  try {
    const query = filterByAiring
      ? `query ($sort: [MediaSort], $isAdult: Boolean) {
          Page(page: 1, perPage: 50) {
            media(type: ANIME, sort: $sort, status: RELEASING, isAdult: $isAdult) {
              ${mediaFragment()}
            }
          }
        }`
      : `query ($sort: [MediaSort], $isAdult: Boolean) {
          Page(page: 1, perPage: 50) {
            media(type: ANIME, sort: $sort, isAdult: $isAdult) {
              ${mediaFragment()}
            }
          }
        }`;
    const data = await anilistQuery(query, { sort: [sort, "POPULARITY_DESC"], isAdult: false });
    const results = (data?.Page?.media ?? []).map(mapMedia);
    return res.json({ data: results });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/seasonal", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const season = month <= 3 ? "WINTER" : month <= 6 ? "SPRING" : month <= 9 ? "SUMMER" : "FALL";
  try {
    const data = await anilistQuery(
      `query ($season: MediaSeason, $year: Int, $isAdult: Boolean) {
        Page(page: 1, perPage: 50) {
          media(type: ANIME, season: $season, seasonYear: $year, isAdult: $isAdult, sort: POPULARITY_DESC) {
            ${mediaFragment()}
          }
        }
      }`,
      { season, year, isAdult: false }
    );
    const results = (data?.Page?.media ?? []).map(mapMedia);
    return res.json({ data: results });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/info/:id", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { id } = req.params;
  const { dub = "false" } = req.query as any;
  const isDub = dub === "true";
  try {
    const data = await anilistQuery(
      `query ($id: Int, $isAdult: Boolean) {
        Media(id: $id, type: ANIME, isAdult: $isAdult) {
          ${mediaFragment()}
          characters(sort: ROLE, perPage: 8) { edges { role node { name { full } image { medium } } } }
        }
      }`,
      { id: parseInt(id), isAdult: false }
    );
    const media = data?.Media;
    if (!media) return res.status(404).json({ error: "Not found" });
    const mapped = mapMedia(media);
    const chars = media.characters?.edges?.map((e: any) => ({
      role: e.role,
      name: e.node.name?.full,
      image: e.node.image?.medium,
    })) ?? [];

    return res.json({ ...mapped, characters: chars });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/genre", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { genre = "Action", sort = "POPULARITY_DESC", page = "1" } = req.query as any;
  try {
    const data = await anilistQuery(
      `query ($genre: String, $sort: [MediaSort], $page: Int, $isAdult: Boolean) {
        Page(page: $page, perPage: 50) {
          media(type: ANIME, genre_in: [$genre], sort: $sort, isAdult: $isAdult) {
            ${mediaFragment()}
          }
        }
      }`,
      { genre, sort: [sort, "POPULARITY_DESC"], page: parseInt(page), isAdult: false }
    );
    const results = (data?.Page?.media ?? []).map(mapMedia);
    return res.json({ data: results });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/video-proxy", async (req, res) => {
  const { token } = req.query as any;
  if (token) req.headers["authorization"] = `Bearer ${token}`;
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { url } = req.query as any;
  if (!url) return res.status(400).send("url required");

  try {
    const upstream = await fetch(decodeURIComponent(url), {
      headers: {
        "Referer": "https://allanime.day",
        "Origin": "https://allanime.day",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        ...(req.headers["range"] ? { "Range": req.headers["range"] as string } : {}),
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send("Upstream error");
    }

    const ct = upstream.headers.get("content-type") ?? "application/octet-stream";
    res.setHeader("Content-Type", ct.includes("m3u8") ? ct : "video/mp4");
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Access-Control-Allow-Origin", "*");
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) res.setHeader("Content-Length", contentLength);
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) res.setHeader("Content-Range", contentRange);
    res.status(upstream.status);

    if (!upstream.body) return res.end();
    const reader = upstream.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) { res.end(); break; }
        if (!res.write(value)) {
          await new Promise(resolve => res.once("drain", resolve));
        }
      }
    };
    req.on("close", () => reader.cancel());
    await pump();
  } catch (e: any) {
    if (!res.headersSent) res.status(500).send(e.message);
  }
});

router.get("/anime/stream", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { malId, title, ep = "1", dub = "false" } = req.query as any;
  if (!title) return res.status(400).json({ error: "title required" });
  const isDub = dub === "true";

  try {
    const showId = await findAllAnimeId(malId ? parseInt(malId) : null, title);
    if (!showId) return res.json({ sources: [], error: "Anime não encontrado no AllAnime" });
    const sources = await getAllAnimeSources(showId, String(ep), isDub);
    return res.json({ sources, showId });
  } catch (e: any) {
    return res.status(500).json({ error: e.message, sources: [] });
  }
});

router.get("/anime/jikan/:id", async (req, res) => {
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

router.get("/anime/movies", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { page = "1" } = req.query as any;
  try {
    const data = await anilistQuery(
      `query ($page: Int, $isAdult: Boolean) {
        Page(page: $page, perPage: 50) {
          media(type: ANIME, format: MOVIE, sort: POPULARITY_DESC, isAdult: $isAdult) {
            ${mediaFragment()}
          }
        }
      }`,
      { page: parseInt(page), isAdult: false }
    );
    const results = (data?.Page?.media ?? []).map(mapMedia);
    return res.json({ data: results });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/genres", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { genre = "Action", page = "1" } = req.query as any;
  try {
    const data = await anilistQuery(
      `query ($genre: String, $page: Int, $isAdult: Boolean) {
        Page(page: $page, perPage: 50) {
          media(type: ANIME, genre: $genre, sort: POPULARITY_DESC, isAdult: $isAdult) {
            ${mediaFragment()}
          }
        }
      }`,
      { genre, page: parseInt(page), isAdult: false }
    );
    const results = (data?.Page?.media ?? []).map(mapMedia);
    return res.json({ data: results });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

export default router;
