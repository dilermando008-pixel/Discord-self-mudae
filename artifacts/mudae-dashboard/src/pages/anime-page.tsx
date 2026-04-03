import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Play, Maximize, Minimize, X,
  Star, Tv, Film, Loader2, AlertCircle, Clock, ChevronLeft,
  ChevronRight, PlayCircle, BookOpen, Mic2, Type, ExternalLink,
  Calendar, Layers, Info, Volume2, VolumeX, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const BASE = import.meta.env.BASE_URL as string;
function authHeaders() {
  const t = localStorage.getItem("mudae_token");
  return { Authorization: `Bearer ${t}`, "Content-Type": "application/json" };
}
async function apiFetch(path: string) {
  const url = `${BASE}${path.replace(/^\//, "")}`;
  const r = await fetch(url, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface AnimeMedia {
  id: string;
  malId: number | null;
  title: string;
  titleEn: string | null;
  titleJp: string | null;
  image: string;
  cover: string;
  rating: number | null;
  episodes: number | null;
  status: string | null;
  genres: string[];
  season: string | null;
  year: number | null;
  format: string | null;
  description: string | null;
  studios: string[];
  characters?: { role: string; name: string; image: string }[];
  nextEpisode?: { episode: number; airingAt: number } | null;
  relations?: { type: string; id: string; title: string; image: string; mediaType: string }[];
}

interface EpItem {
  id: string;
  num: number;
  title?: string;
}

interface SeasonEntry {
  id: string;
  title: string;
  image: string;
  mediaType: string | null;
}

interface HistoryEntry {
  animeId: string;
  malId: number | null;
  title: string;
  image: string;
  episodeNum: number;
  watchedAt: number;
}

const HISTORY_KEY = "anime_watch_history";
function loadHistory(): HistoryEntry[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]"); }
  catch { return []; }
}
function saveHistory(entry: Omit<HistoryEntry, "watchedAt">) {
  const prev = loadHistory().filter(h => h.animeId !== entry.animeId || h.episodeNum !== entry.episodeNum);
  const next = [{ ...entry, watchedAt: Date.now() }, ...prev].slice(0, 30);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}
function clearHistory() { localStorage.removeItem(HISTORY_KEY); }

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useList(endpoint: string, deps: any[] = []) {
  const [data, setData] = useState<AnimeMedia[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setLoading(true); setError(null);
    apiFetch(endpoint)
      .then(d => setData(d.data ?? d.results ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, deps);
  return { data, loading, error };
}

function useAnimeSearch(query: string, dub: boolean) {
  const [data, setData] = useState<AnimeMedia[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!query.trim()) { setData([]); return; }
    setLoading(true); setError(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      apiFetch(`/api/anime/search?q=${encodeURIComponent(query)}&dub=${dub}`)
        .then(d => { if (!ctrl.signal.aborted) setData(d.results ?? []); })
        .catch(e => { if (!ctrl.signal.aborted) setError(e.message); })
        .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    }, 500);
    return () => { ctrl.abort(); clearTimeout(timer); };
  }, [query, dub]);
  return { data, loading, error };
}

function useAnimeInfo(id: string | null, dub: boolean) {
  const [data, setData] = useState<AnimeMedia | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!id) { setData(null); return; }
    setLoading(true); setData(null); setError(null);
    apiFetch(`/api/anime/info/${encodeURIComponent(id)}?dub=${dub}`)
      .then(d => setData(d))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, dub]);
  return { data, loading, error };
}

interface StreamSource { url: string; name: string; proxy?: boolean }

function useStreamSources(malId: number | null, title: string, ep: number, dub: boolean) {
  const [sources, setSources] = useState<StreamSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setLoading(true); setSources([]); setError(null);
    apiFetch(`/api/anime/stream?malId=${malId ?? ""}&title=${encodeURIComponent(title)}&ep=${ep}&dub=${dub}`)
      .then(d => setSources(d.sources ?? []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [malId, title, ep, dub]);
  return { sources, loading, error };
}

// ─── AnimeCard ────────────────────────────────────────────────────────────────

function AnimeCard({ anime, onSelect, isDub }: { anime: AnimeMedia; onSelect: (a: AnimeMedia) => void; isDub?: boolean }) {
  return (
    <motion.div
      className="cursor-pointer group relative overflow-hidden rounded-xl border border-white/10 bg-black/40 hover:border-primary/50 transition-all duration-300"
      whileHover={{ scale: 1.03, y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(anime)}
    >
      <div className="relative aspect-[2/3] overflow-hidden">
        {anime.image ? (
          <img
            src={anime.image}
            alt={anime.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-secondary/30 flex items-center justify-center">
            <Film className="w-10 h-10 text-muted-foreground/40" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
        <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
          {isDub && <Badge className="text-[0.6rem] bg-blue-600/90 text-white border-0 px-1.5 py-0.5">DUB</Badge>}
          <Badge className="text-[0.6rem] bg-purple-600/90 text-white border-0 px-1.5 py-0.5">SUB</Badge>
        </div>
        {anime.rating != null && (
          <div className="absolute top-2 right-2 flex items-center gap-0.5 bg-black/70 rounded px-1.5 py-0.5">
            <Star className="w-2.5 h-2.5 text-yellow-400 fill-yellow-400" />
            <span className="text-[0.65rem] text-yellow-400 font-bold">{anime.rating.toFixed(1)}</span>
          </div>
        )}
        {anime.format && (
          <div className="absolute bottom-10 right-2">
            <Badge className="text-[0.55rem] bg-black/60 text-white/70 border-0 px-1 py-0">{anime.format}</Badge>
          </div>
        )}
        <div className="absolute bottom-0 inset-x-0 p-2">
          <p className="text-white text-xs font-semibold line-clamp-2 leading-tight">{anime.title}</p>
          {anime.episodes != null && (
            <p className="text-white/50 text-[0.6rem] mt-0.5">{anime.episodes} eps</p>
          )}
        </div>
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="bg-primary/90 rounded-full p-3 shadow-lg shadow-primary/50">
            <Play className="w-6 h-6 text-white fill-white" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── EmbedPlayer ──────────────────────────────────────────────────────────────

function EmbedPlayer({
  malId, episodeNum, episodeTitle, animeTitle, isDub, onClose, onPrev, onNext, hasPrev, hasNext,
}: {
  malId: number | null;
  episodeNum: number;
  episodeTitle: string;
  animeTitle: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  isDub?: boolean;
}) {
  const { sources, loading, error } = useStreamSources(malId, animeTitle, episodeNum, isDub ?? false);
  const [srcIdx, setSrcIdx] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setSrcIdx(0); }, [sources]);

  const activeSource = sources[srcIdx] ?? null;
  const token = localStorage.getItem("mudae_token") ?? "";
  const activeUrl = activeSource
    ? activeSource.proxy
      ? `${BASE}api/anime/video-proxy?token=${encodeURIComponent(token)}&url=${encodeURIComponent(activeSource.url)}`
      : activeSource.url
    : null;
  const malUrl = malId
    ? `https://myanimelist.net/anime/${malId}`
    : `https://myanimelist.net/anime/search.php?q=${encodeURIComponent(animeTitle)}`;

  const toggleFs = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setFullscreen(true);
    } else {
      document.exitFullscreen();
      setFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-[60] bg-black flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/90 border-b border-white/10 shrink-0 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors p-1">
            <X className="w-5 h-5" />
          </button>
          <div>
            <p className="text-white font-semibold text-sm line-clamp-1">{animeTitle}</p>
            <p className="text-white/50 text-xs">{episodeTitle}</p>
          </div>
        </div>

        {/* Server selector */}
        {sources.length > 1 && (
          <div className="flex items-center gap-1 flex-wrap">
            {sources.map((s, i) => (
              <button
                key={i}
                onClick={() => setSrcIdx(i)}
                className={cn(
                  "px-2 py-0.5 rounded text-xs font-medium transition-colors",
                  i === srcIdx ? "bg-primary text-white" : "bg-white/10 text-white/60 hover:bg-white/20"
                )}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          {hasPrev && (
            <button onClick={onPrev} className="text-white/70 hover:text-white transition-colors p-1 hover:bg-white/10 rounded">
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {hasNext && (
            <button onClick={onNext} className="text-white/70 hover:text-white transition-colors p-1 hover:bg-white/10 rounded">
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
          {/* PT-BR dub button — opens AnimeFire in browser (server-side blocked by Cloudflare) */}
          <a
            href={`https://animefire.plus/pesquisar/${encodeURIComponent(animeTitle.toLowerCase().replace(/\s+/g, "-"))}/1`}
            target="_blank"
            rel="noopener noreferrer"
            title="Assistir dublado PT-BR no AnimeFire"
            className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-green-700/30 border border-green-600/40 text-green-400 hover:bg-green-700/50 hover:text-green-300 transition-colors"
          >
            🇧🇷 PT-BR
          </a>
          <a href={malUrl} target="_blank" rel="noopener noreferrer"
            className="text-white/70 hover:text-white transition-colors p-1 hover:bg-white/10 rounded" title="MAL">
            <ExternalLink className="w-4 h-4" />
          </a>
          <button onClick={toggleFs} className="text-white/70 hover:text-white transition-colors p-1 hover:bg-white/10 rounded">
            {fullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Player area */}
      <div ref={containerRef} className="flex-1 relative bg-black">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-3" />
              <p className="text-white/60 text-sm">Buscando fontes de streaming...</p>
            </div>
          </div>
        )}

        {!loading && (error || sources.length === 0) && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center max-w-sm">
              <AlertCircle className="w-10 h-10 text-destructive mx-auto mb-3" />
              <p className="text-white/80 font-medium mb-2">Episódio não disponível</p>
              <p className="text-white/50 text-sm mb-4">
                {error ?? "Nenhuma fonte encontrada. Tente outro episódio ou anime."}
              </p>
              <a href={malUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg text-sm transition-colors">
                <ExternalLink className="w-4 h-4" />
                Ver no MyAnimeList
              </a>
            </div>
          </div>
        )}

        {activeUrl && !loading && (
          activeSource?.proxy ? (
            <video
              key={activeUrl}
              src={activeUrl}
              className="w-full h-full"
              controls
              autoPlay
              playsInline
              preload="metadata"
              controlsList="nodownload"
            />
          ) : (
            <iframe
              key={activeUrl}
              src={activeUrl}
              className="w-full h-full border-0"
              allowFullScreen
              allow="fullscreen; autoplay; encrypted-media; picture-in-picture"
              title={`${animeTitle} - ${episodeTitle}`}
            />
          )
        )}
      </div>
    </motion.div>
  );
}

// ─── AnimeDetail ──────────────────────────────────────────────────────────────

function AnimeDetail({
  anime, isDub, onBack, onPlay, onSelectAnime, knownSeasons = [],
}: {
  anime: AnimeMedia;
  isDub: boolean;
  onBack: () => void;
  onPlay: (ep: EpItem, episodes: EpItem[]) => void;
  onSelectAnime?: (a: AnimeMedia, seasons: SeasonEntry[]) => void;
  knownSeasons?: SeasonEntry[];
}) {
  const { data: detail, loading, error } = useAnimeInfo(anime.id, isDub);
  const epCount = detail?.episodes ?? anime.episodes ?? 0;
  const episodes: EpItem[] = epCount > 0
    ? Array.from({ length: epCount }, (_, i) => ({ id: `ep-${i + 1}`, num: i + 1 }))
    : [];
  const [epPage, setEpPage] = useState(0);
  const PER_PAGE = 48;
  const pageEps = episodes.slice(epPage * PER_PAGE, (epPage + 1) * PER_PAGE);
  const totalPages = Math.ceil(episodes.length / PER_PAGE);

  const displayed = detail ?? anime;

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-black/95 overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Banner */}
      {displayed.cover && (
        <div className="absolute top-0 inset-x-0 h-72 overflow-hidden">
          <img src={displayed.cover} alt="" className="w-full h-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black" />
        </div>
      )}

      <div className="relative max-w-5xl mx-auto px-4 pt-8 pb-16">
        {/* Back */}
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-white/70 hover:text-white mb-8 transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
          <span className="text-sm">Voltar</span>
        </button>

        {/* Info section */}
        <div className="flex gap-6 mb-8">
          <div className="shrink-0 w-40 md:w-52">
            <img
              src={displayed.image}
              alt={displayed.title}
              className="w-full rounded-xl shadow-2xl"
            />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-1 line-clamp-2">{displayed.title}</h1>
            {displayed.titleEn && displayed.titleEn !== displayed.title && (
              <p className="text-white/50 text-sm mb-3">{displayed.titleEn}</p>
            )}

            <div className="flex flex-wrap gap-2 mb-4">
              {displayed.rating != null && (
                <div className="flex items-center gap-1 bg-yellow-500/20 text-yellow-400 rounded-lg px-2 py-1">
                  <Star className="w-3.5 h-3.5 fill-yellow-400" />
                  <span className="text-sm font-bold">{displayed.rating.toFixed(1)}</span>
                </div>
              )}
              {displayed.episodes != null && (
                <div className="flex items-center gap-1 bg-blue-500/20 text-blue-400 rounded-lg px-2 py-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span className="text-sm">{displayed.episodes} eps</span>
                </div>
              )}
              {displayed.year && (
                <div className="flex items-center gap-1 bg-white/10 text-white/70 rounded-lg px-2 py-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="text-sm">{displayed.year}</span>
                </div>
              )}
              {displayed.status && (
                <div className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-sm",
                  displayed.status === "RELEASING" ? "bg-green-500/20 text-green-400" :
                    displayed.status === "FINISHED" ? "bg-white/10 text-white/60" : "bg-orange-500/20 text-orange-400")}>
                  {displayed.status === "RELEASING" ? "Em exibição" :
                    displayed.status === "FINISHED" ? "Finalizado" : displayed.status}
                </div>
              )}
              {displayed.format && (
                <div className="bg-white/10 text-white/60 rounded-lg px-2 py-1 text-sm">{displayed.format}</div>
              )}
            </div>

            {displayed.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                {displayed.genres.map(g => (
                  <Badge key={g} className="bg-primary/20 text-primary border-0 hover:bg-primary/30 text-xs">{g}</Badge>
                ))}
              </div>
            )}

            {displayed.studios.length > 0 && (
              <p className="text-white/50 text-sm mb-3">
                Studio: <span className="text-white/80">{displayed.studios.join(", ")}</span>
              </p>
            )}

            {displayed.description && (
              <p className="text-white/60 text-sm leading-relaxed line-clamp-4">{displayed.description.replace(/<[^>]+>/g, "")}</p>
            )}

            {loading && (
              <div className="flex items-center gap-2 text-white/50 text-sm mt-3">
                <Loader2 className="w-4 h-4 animate-spin" />
                Carregando detalhes...
              </div>
            )}
          </div>
        </div>

        {/* Seasons selector */}
        {(() => {
          const relSeasons = (displayed.relations ?? []).filter(r =>
            ["SEQUEL", "PREQUEL", "PARENT", "ALTERNATIVE_VERSION"].includes(r.type) &&
            ["TV", "TV_SHORT", "ONA", "MOVIE"].includes(r.mediaType ?? "")
          );

          const prequels = relSeasons.filter(r => r.type === "PREQUEL" || r.type === "PARENT");
          const sequels = relSeasons.filter(r => r.type === "SEQUEL");
          const alts = relSeasons.filter(r => r.type === "ALTERNATIVE_VERSION");

          // Build from relations
          const relMain: SeasonEntry[] = [
            ...prequels.map(r => ({ id: r.id, title: r.title ?? "", image: r.image ?? "", mediaType: r.mediaType ?? null })),
            { id: displayed.id, title: displayed.title, image: displayed.image, mediaType: displayed.format ?? null },
            ...sequels.map(r => ({ id: r.id, title: r.title ?? "", image: r.image ?? "", mediaType: r.mediaType ?? null })),
          ];

          // Merge with knownSeasons: accumulate discovered seasons across navigation
          const mergedMap = new Map<string, SeasonEntry>();
          knownSeasons.forEach(s => mergedMap.set(s.id, s));
          relMain.forEach(s => mergedMap.set(s.id, s));
          // Preserve ordering: knownSeasons order first, then append any new ones
          const orderedIds = [
            ...knownSeasons.map(s => s.id),
            ...relMain.map(s => s.id).filter(id => !knownSeasons.find(k => k.id === id)),
          ];
          const finalSeasons: SeasonEntry[] = orderedIds.map(id => mergedMap.get(id)!).filter(Boolean);

          if (finalSeasons.length <= 1 && !alts.length) return null;

          const currentIdx = finalSeasons.findIndex(s => s.id === displayed.id);
          const currentSeasonNum = currentIdx + 1;

          const navigateTo = (entry: SeasonEntry) => {
            onSelectAnime?.(
              {
                id: entry.id, malId: null, title: entry.title, titleEn: null, titleJp: null,
                image: entry.image, cover: entry.image, rating: null, episodes: null,
                status: null, genres: [], season: null, year: null,
                format: entry.mediaType, description: null, studios: [], relations: [],
              },
              finalSeasons
            );
          };

          return (
            <div className="mb-8">
              <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" />
                Temporadas
                {currentSeasonNum > 0 && (
                  <span className="text-white/40 text-sm font-normal ml-1">— assistindo T{currentSeasonNum}</span>
                )}
              </h2>

              {/* Numbered season buttons */}
              <div className="flex flex-wrap gap-2 mb-3">
                {finalSeasons.map((s, i) => {
                  const isCurrent = s.id === displayed.id;
                  return (
                    <button
                      key={s.id}
                      title={s.title}
                      disabled={isCurrent}
                      onClick={() => navigateTo(s)}
                      className={cn(
                        "relative px-4 py-2 rounded-xl text-sm font-bold transition-all border",
                        isCurrent
                          ? "bg-primary text-white border-primary shadow-lg shadow-primary/40 cursor-default scale-105"
                          : "bg-white/8 border-white/15 text-white/70 hover:bg-white/15 hover:text-white hover:border-white/30"
                      )}
                    >
                      <span className="block text-xs opacity-60 font-normal leading-none mb-0.5">Temporada</span>
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              {/* Alternative versions */}
              {alts.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {alts.map((r) => (
                    <button
                      key={r.id}
                      title={r.title ?? ""}
                      onClick={() => navigateTo({ id: r.id, title: r.title ?? "", image: r.image ?? "", mediaType: r.mediaType ?? null })}
                      className="px-3 py-1.5 rounded-lg text-xs border bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/80 transition-all"
                    >
                      {r.title ?? "Versão alternativa"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Episodes */}
        {loading && episodes.length === 0 ? (
          <div className="text-center py-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-3" />
            <p className="text-white/50">Buscando episódios...</p>
          </div>
        ) : episodes.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">
                Episódios <span className="text-white/40 text-sm font-normal">({episodes.length} total)</span>
              </h2>
              {isDub && (
                <Badge className="bg-blue-600/80 text-white border-0">
                  <Mic2 className="w-3 h-3 mr-1" /> DUB
                </Badge>
              )}
            </div>

            {/* Page selector */}
            {totalPages > 1 && (
              <div className="flex gap-2 flex-wrap mb-4">
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    key={i}
                    onClick={() => setEpPage(i)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-sm transition-colors",
                      epPage === i ? "bg-primary text-white" : "bg-white/10 text-white/70 hover:bg-white/20"
                    )}
                  >
                    {i * PER_PAGE + 1}–{Math.min((i + 1) * PER_PAGE, episodes.length)}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 gap-1.5">
              {pageEps.map((ep) => (
                <button
                  key={ep.id}
                  onClick={() => onPlay(ep, episodes)}
                  className="group relative aspect-square flex items-center justify-center bg-white/5 hover:bg-primary/40 border border-white/10 hover:border-primary/60 rounded-lg transition-all duration-200 text-sm font-medium text-white/70 hover:text-white"
                  title={ep.title ?? `Episódio ${ep.num}`}
                >
                  {ep.num}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play className="w-4 h-4 text-white fill-white" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : !loading ? (
          <div className="text-center py-12">
            <BookOpen className="w-10 h-10 text-white/20 mx-auto mb-3" />
            <p className="text-white/40 text-sm">Episódios não encontrados no player embutido.</p>
            <p className="text-white/30 text-xs mt-1">Tente procurar no site diretamente.</p>
            <a
              href={`https://myanimelist.net/anime/${anime.malId ?? `search.php?q=${encodeURIComponent(anime.titleEn ?? anime.title)}`}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-4 bg-primary/30 hover:bg-primary/50 text-white px-4 py-2 rounded-lg text-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Ver no MyAnimeList
            </a>
          </div>
        ) : null}

        {/* Characters */}
        {detail?.characters && detail.characters.length > 0 && (
          <div className="mt-10">
            <h2 className="text-lg font-bold text-white mb-4">Personagens</h2>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
              {detail.characters.map((c, i) => (
                <div key={i} className="text-center">
                  <img src={c.image} alt={c.name} className="w-full aspect-square object-cover rounded-full mb-1 border border-white/10" loading="lazy" />
                  <p className="text-white/60 text-[0.6rem] line-clamp-2">{c.name}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── AnimeGrid ────────────────────────────────────────────────────────────────

function AnimeGrid({ data, loading, error, isDub, onSelect }: {
  data: AnimeMedia[];
  loading: boolean;
  error: string | null;
  isDub?: boolean;
  onSelect: (a: AnimeMedia) => void;
}) {
  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="text-center">
        <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-3" />
        <p className="text-white/40 text-sm">Carregando animes...</p>
      </div>
    </div>
  );
  if (error) return (
    <div className="flex items-center justify-center py-24">
      <div className="text-center max-w-xs">
        <AlertCircle className="w-10 h-10 text-destructive mx-auto mb-3" />
        <p className="text-white/60 text-sm">{error}</p>
      </div>
    </div>
  );
  if (!data.length) return (
    <div className="flex items-center justify-center py-24">
      <div className="text-center">
        <Film className="w-10 h-10 text-white/20 mx-auto mb-3" />
        <p className="text-white/40 text-sm">Nenhum resultado.</p>
      </div>
    </div>
  );
  return (
    <motion.div
      className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {data.map(a => (
        <AnimeCard key={a.id} anime={a} onSelect={onSelect} isDub={isDub} />
      ))}
    </motion.div>
  );
}

// ─── ContinueWatching ─────────────────────────────────────────────────────────

function ContinueWatching({ onSelect, onClear }: {
  onSelect: (entry: HistoryEntry) => void;
  onClear: () => void;
}) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  useEffect(() => { setHistory(loadHistory()); }, []);
  if (!history.length) return null;

  // Show most recent episode per anime
  const seen = new Set<string>();
  const unique = history.filter(h => { if (seen.has(h.animeId)) return false; seen.add(h.animeId); return true; });

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <PlayCircle className="w-4 h-4 text-primary" />
          Continue Assistindo
        </h2>
        <button onClick={() => { clearHistory(); setHistory([]); onClear(); }}
          className="text-xs text-white/30 hover:text-white/60 transition-colors">
          Limpar
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
        {unique.map(h => (
          <button
            key={h.animeId}
            onClick={() => onSelect(h)}
            className="shrink-0 group relative w-28"
          >
            <div className="relative rounded-xl overflow-hidden aspect-[2/3] mb-1.5 border border-white/10 group-hover:border-primary/50 transition-colors">
              {h.image ? (
                <img src={h.image} alt={h.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              ) : (
                <div className="w-full h-full bg-secondary/30 flex items-center justify-center">
                  <Film className="w-6 h-6 text-white/20" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <div className="absolute bottom-1.5 left-0 right-0 px-1.5">
                <div className="bg-primary/90 text-white text-[0.6rem] font-bold rounded px-1.5 py-0.5 text-center">
                  Ep. {h.episodeNum}
                </div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="bg-primary/80 rounded-full p-2">
                  <Play className="w-4 h-4 text-white fill-white" />
                </div>
              </div>
            </div>
            <p className="text-white/70 text-[0.65rem] line-clamp-2 leading-tight text-left group-hover:text-white transition-colors">
              {h.title}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── AnimePage ────────────────────────────────────────────────────────────────

type Tab = "popular" | "airing" | "seasonal" | "movies" | "top" | "search" | "genre";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "popular", label: "Populares", icon: <Star className="w-3.5 h-3.5" /> },
  { id: "airing", label: "No Ar", icon: <Tv className="w-3.5 h-3.5" /> },
  { id: "seasonal", label: "Temporada", icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: "top", label: "Top", icon: <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" /> },
  { id: "movies", label: "Filmes", icon: <Film className="w-3.5 h-3.5" /> },
  { id: "genre", label: "Gênero", icon: <Layers className="w-3.5 h-3.5" /> },
  { id: "search", label: "Buscar", icon: <Search className="w-3.5 h-3.5" /> },
];

const GENRES: { label: string; value: string }[] = [
  { label: "Ação", value: "Action" },
  { label: "Aventura", value: "Adventure" },
  { label: "Comédia", value: "Comedy" },
  { label: "Drama", value: "Drama" },
  { label: "Fantasia", value: "Fantasy" },
  { label: "Horror", value: "Horror" },
  { label: "Mecha", value: "Mecha" },
  { label: "Mistério", value: "Mystery" },
  { label: "Psicológico", value: "Psychological" },
  { label: "Romance", value: "Romance" },
  { label: "Ficção Científica", value: "Sci-Fi" },
  { label: "Slice of Life", value: "Slice of Life" },
  { label: "Esportes", value: "Sports" },
  { label: "Sobrenatural", value: "Supernatural" },
  { label: "Thriller", value: "Thriller" },
  { label: "Mahou Shoujo", value: "Mahou Shoujo" },
];

export function AnimePage() {
  const [tab, setTab] = useState<Tab>("popular");
  const [isDub, setIsDub] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAnime, setSelectedAnime] = useState<AnimeMedia | null>(null);
  const [selectedSeasons, setSelectedSeasons] = useState<SeasonEntry[]>([]);
  const [playingEp, setPlayingEp] = useState<{ ep: EpItem; anime: AnimeMedia; episodes: EpItem[] } | null>(null);
  const [selectedGenre, setSelectedGenre] = useState("Action");
  const [historyTick, setHistoryTick] = useState(0);

  const trending = useList(`/api/anime/trending?filter=popular`);
  const airing = useList(`/api/anime/trending?filter=airing`);
  const seasonal = useList(`/api/anime/seasonal`);
  const movies = useList(`/api/anime/movies`);
  const top = useList(`/api/anime/trending?filter=score`);
  const genre = useList(`/api/anime/genre?genre=${encodeURIComponent(selectedGenre)}`, [selectedGenre]);
  const searchResult = useAnimeSearch(searchQuery, isDub);

  const getListForTab = () => {
    switch (tab) {
      case "popular": return trending;
      case "airing": return airing;
      case "seasonal": return seasonal;
      case "movies": return movies;
      case "top": return top;
      case "genre": return genre;
      case "search": return searchResult;
      default: return trending;
    }
  };

  const list = getListForTab();

  const handleSelectAnime = (a: AnimeMedia, seasons: SeasonEntry[] = []) => {
    setSelectedAnime(a);
    setSelectedSeasons(seasons);
  };

  const handleHistorySelect = (entry: HistoryEntry) => {
    const a: AnimeMedia = {
      id: entry.animeId, malId: entry.malId, title: entry.title,
      titleEn: null, titleJp: null, image: entry.image, cover: entry.image,
      rating: null, episodes: null, status: null, genres: [], season: null,
      year: null, format: null, description: null, studios: [], relations: [],
    };
    setSelectedAnime(a);
    setSelectedSeasons([]);
  };

  const handlePlay = (anime: AnimeMedia, ep: EpItem, episodes: EpItem[]) => {
    setPlayingEp({ ep, anime, episodes });
    setSelectedAnime(null);
    saveHistory({ animeId: anime.id, malId: anime.malId, title: anime.title, image: anime.image, episodeNum: ep.num });
    setHistoryTick(t => t + 1);
  };

  const handlePrev = () => {
    if (!playingEp) return;
    const idx = playingEp.episodes.findIndex(e => e.id === playingEp.ep.id);
    if (idx > 0) {
      const ep = playingEp.episodes[idx - 1];
      setPlayingEp({ ...playingEp, ep });
      saveHistory({ animeId: playingEp.anime.id, malId: playingEp.anime.malId, title: playingEp.anime.title, image: playingEp.anime.image, episodeNum: ep.num });
      setHistoryTick(t => t + 1);
    }
  };

  const handleNext = () => {
    if (!playingEp) return;
    const idx = playingEp.episodes.findIndex(e => e.id === playingEp.ep.id);
    if (idx < playingEp.episodes.length - 1) {
      const ep = playingEp.episodes[idx + 1];
      setPlayingEp({ ...playingEp, ep });
      saveHistory({ animeId: playingEp.anime.id, malId: playingEp.anime.malId, title: playingEp.anime.title, image: playingEp.anime.image, episodeNum: ep.num });
      setHistoryTick(t => t + 1);
    }
  };

  return (
    <div className="min-h-full bg-background">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center gap-4 flex-wrap">
            {/* Tabs */}
            <div className="flex gap-1">
              {TABS.map(t => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                    tab === t.id
                      ? "bg-primary text-white shadow-lg shadow-primary/30"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            <div className="ml-auto flex items-center gap-2">
              {/* DUB / SUB toggle */}
              <button
                onClick={() => setIsDub(d => !d)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                  isDub
                    ? "bg-blue-600/20 border-blue-500/50 text-blue-400"
                    : "bg-muted border-border text-muted-foreground hover:text-foreground"
                )}
              >
                {isDub ? <Mic2 className="w-3.5 h-3.5" /> : <Type className="w-3.5 h-3.5" />}
                {isDub ? "DUB" : "SUB"}
              </button>
            </div>
          </div>

          {/* Search bar */}
          {tab === "search" && (
            <div className="mt-3 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar anime (ex: Attack on Titan, Frieren...)"
                className="pl-9"
                autoFocus
              />
            </div>
          )}

          {/* Genre filter pills */}
          {tab === "genre" && (
            <div className="mt-3 flex gap-2 flex-wrap">
              {GENRES.map(g => (
                <button
                  key={g.value + g.label}
                  onClick={() => setSelectedGenre(g.value)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-medium transition-all border",
                    selectedGenre === g.value
                      ? "bg-primary border-primary text-white shadow shadow-primary/30"
                      : "bg-white/5 border-white/15 text-white/60 hover:bg-white/10 hover:text-white"
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Continue Watching */}
        <ContinueWatching
          key={historyTick}
          onSelect={handleHistorySelect}
          onClear={() => setHistoryTick(t => t + 1)}
        />

        <AnimeGrid
          data={list.data as AnimeMedia[]}
          loading={list.loading}
          error={list.error}
          isDub={isDub}
          onSelect={handleSelectAnime}
        />
      </div>

      {/* Detail overlay */}
      <AnimatePresence>
        {selectedAnime && !playingEp && (
          <AnimeDetail
            key={selectedAnime.id}
            anime={selectedAnime}
            isDub={isDub}
            onBack={() => setSelectedAnime(null)}
            onPlay={(ep, episodes) => handlePlay(selectedAnime, ep, episodes)}
            onSelectAnime={(a, seasons) => handleSelectAnime(a, seasons)}
            knownSeasons={selectedSeasons}
          />
        )}
      </AnimatePresence>

      {/* Player overlay */}
      <AnimatePresence>
        {playingEp && (
          <EmbedPlayer
            key={`${playingEp.anime.id}-${playingEp.ep.num}`}
            malId={playingEp.anime.malId}
            episodeNum={playingEp.ep.num}
            episodeTitle={`Episódio ${playingEp.ep.num}`}
            animeTitle={playingEp.anime.title}
            isDub={isDub}
            onClose={() => setPlayingEp(null)}
            onPrev={handlePrev}
            onNext={handleNext}
            hasPrev={playingEp.episodes.findIndex(e => e.id === playingEp.ep.id) > 0}
            hasNext={playingEp.episodes.findIndex(e => e.id === playingEp.ep.id) < playingEp.episodes.length - 1}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
