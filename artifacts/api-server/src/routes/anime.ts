import { Router } from "express";
import { getSessionUser } from "./auth";

const router = Router();

const JIKAN = "https://api.jikan.moe/v4";
const ANILIST = "https://graphql.anilist.co";
const GOGOANIME_BASE = "https://anitaku.pe";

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

async function searchGogoanime(title: string, dub = false): Promise<string | null> {
  try {
    const query = dub ? `${title} dub` : title;
    const url = `${GOGOANIME_BASE}/search.html?keyword=${encodeURIComponent(query)}`;
    const html = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.text() : ""));
    const match = html.match(/href="\/category\/([^"]+)"/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

async function getEpisodeList(slug: string): Promise<{ id: string; num: number }[]> {
  try {
    const url = `${GOGOANIME_BASE}/category/${slug}`;
    const html = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.text() : ""));
    const movieId = html.match(/value="(\d+)" id="movie_id"/)?.[1];
    const epEnd = html.match(/ep_end = "(\d+)"/)?.[1];
    if (!movieId || !epEnd) return [];
    const total = parseInt(epEnd);
    return Array.from({ length: total }, (_, i) => ({
      id: `${slug}-episode-${i + 1}`,
      num: i + 1,
    }));
  } catch {
    return [];
  }
}

async function getEpisodeEmbed(episodeId: string): Promise<string | null> {
  try {
    const url = `${GOGOANIME_BASE}/${episodeId}`;
    const html = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.text() : ""));
    const embedMatch = html.match(/class="play-video"[^>]*>\s*<iframe[^>]+src="([^"]+)"/);
    if (embedMatch) return embedMatch[1].startsWith("//") ? `https:${embedMatch[1]}` : embedMatch[1];
    const linkMatch = html.match(/data-video="([^"]+)"/);
    if (linkMatch) return linkMatch[1].startsWith("//") ? `https:${linkMatch[1]}` : linkMatch[1];
    return null;
  } catch {
    return null;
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
        Page(page: 1, perPage: 24) {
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
          Page(page: 1, perPage: 24) {
            media(type: ANIME, sort: $sort, status: RELEASING, isAdult: $isAdult) {
              ${mediaFragment()}
            }
          }
        }`
      : `query ($sort: [MediaSort], $isAdult: Boolean) {
          Page(page: 1, perPage: 24) {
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
        Page(page: 1, perPage: 24) {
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

    const title = mapped.titleEn ?? mapped.title;
    const slug = await searchGogoanime(title, isDub);
    let gogoanimeEpisodes: { id: string; num: number }[] = [];
    if (slug) {
      gogoanimeEpisodes = await getEpisodeList(slug);
    }
    const epCount = mapped.episodes ?? gogoanimeEpisodes.length;
    const episodes = gogoanimeEpisodes.length > 0
      ? gogoanimeEpisodes
      : Array.from({ length: epCount }, (_, i) => ({ id: `${slug ?? "ep"}-episode-${i + 1}`, num: i + 1 }));

    return res.json({ ...mapped, characters: chars, gogoEpisodes: episodes, gogoanimeSlug: slug });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/anime/watch", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { episodeId } = req.query as any;
  if (!episodeId) return res.status(400).json({ error: "episodeId required" });

  try {
    const embedUrl = await getEpisodeEmbed(episodeId);
    if (!embedUrl) return res.status(404).json({ error: "Episode not found", episodeId });
    return res.json({ embedUrl, episodeId, sources: [], headers: {} });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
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
        Page(page: $page, perPage: 24) {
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
        Page(page: $page, perPage: 24) {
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
