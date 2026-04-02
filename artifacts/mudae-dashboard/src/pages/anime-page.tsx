import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Hls from "hls.js";
import {
  Search, Play, Pause, Volume2, VolumeX, Maximize, Minimize,
  Download, Cast, ChevronLeft, ChevronRight, Settings, X,
  Star, Tv, Film, Loader2, AlertCircle, Clock, List,
  FastForward, SkipForward, SkipBack, RefreshCw, Check,
  PlayCircle, BookOpen, Subtitles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const API_URL = import.meta.env.VITE_API_URL as string;
function authHeaders() {
  const t = localStorage.getItem("auth_token");
  return { Authorization: `Bearer ${t}`, "Content-Type": "application/json" };
}
async function apiFetch(path: string) {
  const r = await fetch(`${API_URL}${path}`, { headers: authHeaders() });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface JikanAnime {
  mal_id: number;
  title: string;
  title_english?: string;
  images: { jpg: { large_image_url: string; image_url: string } };
  score: number;
  episodes: number;
  status: string;
  genres: { name: string }[];
  synopsis: string;
  year: number;
  season: string;
  duration: string;
  rating: string;
  type: string;
}

interface ConsumetAnime {
  id: string;
  title: string;
  image: string;
  hasSub: boolean;
  hasDub: boolean;
  subOrDub: string;
  episodes: ConsumetEpisode[];
  totalEpisodes: number;
  description?: string;
}

interface ConsumetEpisode {
  id: string;
  number: number;
  title?: string;
  url: string;
}

interface StreamSource {
  url: string;
  quality: string;
  isM3U8: boolean;
}

interface StreamData {
  sources: StreamSource[];
  headers?: Record<string, string>;
  subtitles?: { url: string; lang: string }[];
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useAnimeSearch(query: string, dub: boolean) {
  const [data, setData] = useState<ConsumetAnime[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim()) { setData([]); return; }
    setLoading(true); setError(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const q = dub ? `${query} dub` : query;
      apiFetch(`/api/anime/search?q=${encodeURIComponent(q)}&type=gogoanime`)
        .then(d => { if (!ctrl.signal.aborted) setData(d.results || []); })
        .catch(e => { if (!ctrl.signal.aborted) setError(e.message); })
        .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    }, 400);
    return () => { ctrl.abort(); clearTimeout(timer); };
  }, [query, dub]);

  return { data, loading, error };
}

function useTrending(filter: string) {
  const [data, setData] = useState<JikanAnime[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/anime/trending?filter=${filter}`)
      .then(d => setData(d.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filter]);
  return { data, loading };
}

function useSeasonal() {
  const [data, setData] = useState<JikanAnime[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    apiFetch("/api/anime/seasonal")
      .then(d => setData(d.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  return { data, loading };
}

function useAnimeInfo(id: string | null) {
  const [data, setData] = useState<ConsumetAnime | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    setLoading(true); setData(null); setError(null);
    apiFetch(`/api/anime/info/${encodeURIComponent(id)}`)
      .then(d => setData(d))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);
  return { data, loading, error };
}

function useStream(episodeId: string | null) {
  const [data, setData] = useState<StreamData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!episodeId) return;
    setLoading(true); setData(null); setError(null);
    apiFetch(`/api/anime/watch?episodeId=${encodeURIComponent(episodeId)}`)
      .then(d => setData(d))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [episodeId]);
  return { data, loading, error };
}

// ─── AnimeCard ────────────────────────────────────────────────────────────────

function AnimeCard({ anime, onSelect, isDub }: { anime: any; onSelect: (a: any) => void; isDub?: boolean }) {
  const title = anime.title || anime.title_english || "Sem título";
  const image = anime.image || anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url;
  const score = anime.score;
  const hasDub = anime.hasDub || isDub;

  return (
    <motion.div
      className="cursor-pointer group relative overflow-hidden rounded-lg border border-white/10 bg-black/40 hover:border-primary/50 transition-all duration-300"
      whileHover={{ scale: 1.03, y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(anime)}
    >
      <div className="relative aspect-[2/3] overflow-hidden">
        {image ? (
          <img src={image} alt={title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" />
        ) : (
          <div className="w-full h-full bg-secondary/30 flex items-center justify-center">
            <Film className="w-10 h-10 text-muted-foreground/40" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
        <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
          {hasDub && <Badge className="text-[0.6rem] bg-blue-600/90 text-white border-0 px-1.5 py-0.5">DUB</Badge>}
          {(anime.hasSub || !hasDub) && <Badge className="text-[0.6rem] bg-purple-600/90 text-white border-0 px-1.5 py-0.5">SUB</Badge>}
        </div>
        {score && (
          <div className="absolute top-2 right-2 flex items-center gap-0.5 bg-black/70 rounded px-1.5 py-0.5">
            <Star className="w-2.5 h-2.5 text-yellow-400 fill-yellow-400" />
            <span className="text-[0.65rem] text-yellow-400 font-bold">{typeof score === "number" ? score.toFixed(1) : score}</span>
          </div>
        )}
        <div className="absolute bottom-0 inset-x-0 p-2">
          <p className="text-white text-xs font-semibold line-clamp-2 leading-tight">{title}</p>
          {anime.totalEpisodes || anime.episodes ? (
            <p className="text-white/50 text-[0.6rem] mt-0.5">{anime.totalEpisodes || anime.episodes} eps</p>
          ) : null}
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

// ─── VideoPlayer ──────────────────────────────────────────────────────────────

interface PlayerProps {
  streamData: StreamData;
  episodeTitle: string;
  animeTitle: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
}

function VideoPlayer({ streamData, episodeTitle, animeTitle, onClose, onPrev, onNext, hasPrev, hasNext }: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [quality, setQuality] = useState("auto");
  const [availableQualities, setAvailableQualities] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState<"speed" | "quality" | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

  const defaultSource = streamData.sources.find(s => s.quality === "default") ||
    streamData.sources.find(s => s.isM3U8) ||
    streamData.sources[0];

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !defaultSource) return;

    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }

    if (defaultSource.isM3U8 && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(defaultSource.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        const quals = data.levels.map((l: any) => {
          if (l.height) return `${l.height}p`;
          if (l.bitrate) return `${Math.round(l.bitrate / 1000)}k`;
          return "auto";
        });
        setAvailableQualities(["auto", ...quals]);
        video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_, d) => {
        if (d.fatal) setError("Erro ao carregar o vídeo. Tente outro servidor.");
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = defaultSource.url;
      video.play().catch(() => {});
    } else {
      video.src = defaultSource.url;
      video.play().catch(() => {});
    }

    return () => { hlsRef.current?.destroy(); };
  }, [defaultSource?.url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    if (!hlsRef.current) return;
    if (quality === "auto") {
      hlsRef.current.currentLevel = -1;
    } else {
      const idx = availableQualities.indexOf(quality) - 1;
      if (idx >= 0) hlsRef.current.currentLevel = idx;
    }
  }, [quality, availableQualities]);

  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => setShowControls(false), 3000);
  }, []);

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play(); else v.pause();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Number(e.target.value);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const vol = Number(e.target.value);
    v.volume = vol;
    setVolume(vol);
    setMuted(vol === 0);
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().then(() => setFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setFullscreen(false));
    }
  };

  const handleDownload = () => {
    if (!defaultSource) return;
    const a = document.createElement("a");
    a.href = defaultSource.url;
    a.download = `${animeTitle} - ${episodeTitle}.mp4`;
    a.click();
  };

  const handleCast = () => {
    if ((window as any).chrome?.cast) {
      alert("Chromecast: abra o player em fullscreen e use o ícone de cast do Chrome.");
    } else {
      const shareUrl = defaultSource?.url;
      if (shareUrl) {
        navigator.clipboard.writeText(shareUrl).then(() => alert("URL do vídeo copiada! Cole no VLC ou app de TV."));
      }
    }
  };

  const skip = (sec: number) => {
    const v = videoRef.current;
    if (v) v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + sec));
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100] bg-black flex flex-col"
      onMouseMove={resetControlsTimer}
      onClick={() => { setShowControls(true); clearTimeout(controlsTimerRef.current); }}
    >
      {/* Header overlay */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="absolute top-0 inset-x-0 z-10 flex items-center gap-3 p-4 bg-gradient-to-b from-black/80 to-transparent"
          >
            <Button size="icon" variant="ghost" className="text-white hover:bg-white/20" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold text-sm truncate">{animeTitle}</p>
              <p className="text-white/60 text-xs truncate">{episodeTitle}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Video */}
      <video
        ref={videoRef}
        className="flex-1 w-full object-contain bg-black"
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
        onDurationChange={() => setDuration(videoRef.current?.duration || 0)}
        onVolumeChange={() => { setVolume(videoRef.current?.volume || 0); setMuted(videoRef.current?.muted || false); }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onError={() => setError("Erro ao carregar. Tente novamente.")}
        playsInline
      />

      {/* Buffering */}
      {buffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Loader2 className="w-12 h-12 text-primary animate-spin" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <AlertCircle className="w-12 h-12 text-red-400" />
          <p className="text-white text-sm">{error}</p>
          <Button size="sm" variant="outline" onClick={() => setError(null)}>Tentar novamente</Button>
        </div>
      )}

      {/* Settings Popover */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
            className="absolute bottom-20 right-4 z-20 bg-black/95 border border-white/20 rounded-xl p-3 min-w-[140px] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            {showSettings === "speed" && (
              <>
                <p className="text-white/50 text-[0.6rem] uppercase font-bold mb-2">Velocidade</p>
                {SPEEDS.map(s => (
                  <button key={s} onClick={() => { setSpeed(s); setShowSettings(null); }}
                    className={cn("w-full text-left px-2 py-1.5 rounded text-sm transition-colors flex items-center gap-2",
                      speed === s ? "text-primary bg-primary/10" : "text-white hover:bg-white/10")}>
                    {speed === s && <Check className="w-3 h-3" />}
                    {s === 1 ? "Normal (1x)" : `${s}x`}
                  </button>
                ))}
              </>
            )}
            {showSettings === "quality" && (
              <>
                <p className="text-white/50 text-[0.6rem] uppercase font-bold mb-2">Qualidade</p>
                {(availableQualities.length > 0 ? availableQualities : streamData.sources.map(s => s.quality)).map(q => (
                  <button key={q} onClick={() => { setQuality(q); setShowSettings(null); }}
                    className={cn("w-full text-left px-2 py-1.5 rounded text-sm transition-colors flex items-center gap-2",
                      quality === q ? "text-primary bg-primary/10" : "text-white hover:bg-white/10")}>
                    {quality === q && <Check className="w-3 h-3" />}
                    {q === "auto" ? "Auto" : q}
                  </button>
                ))}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-0 inset-x-0 z-10 p-4 bg-gradient-to-t from-black/90 to-transparent"
            onClick={e => e.stopPropagation()}
          >
            {/* Progress bar */}
            <div className="mb-3 flex items-center gap-2">
              <span className="text-white/70 text-xs font-mono w-12 text-right shrink-0">{formatTime(currentTime)}</span>
              <input
                type="range" min={0} max={duration || 100} value={currentTime} step={0.1}
                onChange={handleSeek}
                className="flex-1 h-1 accent-primary cursor-pointer"
              />
              <span className="text-white/70 text-xs font-mono w-12 shrink-0">{formatTime(duration)}</span>
            </div>

            {/* Buttons */}
            <div className="flex items-center gap-2">
              <button onClick={() => { onPrev?.(); }} disabled={!hasPrev} className="text-white/70 hover:text-white disabled:opacity-30 transition-colors p-1">
                <SkipBack className="w-5 h-5" />
              </button>
              <button onClick={() => skip(-10)} className="text-white/70 hover:text-white transition-colors p-1">
                <RefreshCw className="w-4 h-4" style={{ transform: "scaleX(-1)" }} />
              </button>
              <button onClick={togglePlay} className="text-white hover:text-primary transition-colors p-1">
                {playing ? <Pause className="w-7 h-7 fill-white" /> : <Play className="w-7 h-7 fill-white" />}
              </button>
              <button onClick={() => skip(10)} className="text-white/70 hover:text-white transition-colors p-1">
                <FastForward className="w-4 h-4" />
              </button>
              <button onClick={() => { onNext?.(); }} disabled={!hasNext} className="text-white/70 hover:text-white disabled:opacity-30 transition-colors p-1">
                <SkipForward className="w-5 h-5" />
              </button>

              {/* Volume */}
              <div className="flex items-center gap-1 ml-1">
                <button onClick={toggleMute} className="text-white/70 hover:text-white transition-colors p-1">
                  {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume}
                  onChange={handleVolume} className="w-16 h-1 accent-primary cursor-pointer" />
              </div>

              <div className="flex-1" />

              {/* Speed indicator */}
              {speed !== 1 && (
                <span className="text-primary text-xs font-bold">{speed}x</span>
              )}

              {/* Settings */}
              <button onClick={() => setShowSettings(s => s === "speed" ? null : "speed")}
                className="text-white/70 hover:text-white transition-colors p-1 text-xs font-bold flex items-center gap-1">
                <FastForward className="w-4 h-4" />
                <span className="text-xs">{speed}x</span>
              </button>
              <button onClick={() => setShowSettings(s => s === "quality" ? null : "quality")}
                className="text-white/70 hover:text-white transition-colors p-1 text-xs font-bold flex items-center gap-1">
                <Settings className="w-4 h-4" />
                <span className="text-xs">{quality}</span>
              </button>
              <button onClick={handleDownload} className="text-white/70 hover:text-white transition-colors p-1" title="Download">
                <Download className="w-5 h-5" />
              </button>
              <button onClick={handleCast} className="text-white/70 hover:text-white transition-colors p-1" title="Enviar para TV">
                <Cast className="w-5 h-5" />
              </button>
              <button onClick={toggleFullscreen} className="text-white/70 hover:text-white transition-colors p-1">
                {fullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── AnimeDetail ──────────────────────────────────────────────────────────────

interface DetailProps {
  jikanAnime: JikanAnime | null;
  consumetId: string | null;
  onBack: () => void;
  onPlay: (episodeId: string, title: string, episodeIdx: number) => void;
}

function AnimeDetail({ jikanAnime, consumetId, onBack, onPlay }: DetailProps) {
  const { data: consumetData, loading, error } = useAnimeInfo(consumetId);
  const [isDub, setIsDub] = useState(false);
  const [dubId, setDubId] = useState<string | null>(null);
  const { data: dubData } = useAnimeInfo(dubId);

  useEffect(() => {
    if (consumetData && consumetData.id && !consumetData.id.includes("-dub")) {
      const potentialDubId = consumetData.id + "-dub";
      setDubId(potentialDubId);
    }
  }, [consumetData]);

  const activeData = isDub && dubData?.episodes?.length ? dubData : consumetData;
  const episodes = activeData?.episodes || [];

  const cover = jikanAnime?.images?.jpg?.large_image_url || jikanAnime?.images?.jpg?.image_url;
  const title = jikanAnime?.title_english || jikanAnime?.title || consumetData?.title || "Carregando...";

  return (
    <div className="flex flex-col gap-6">
      <button onClick={onBack} className="flex items-center gap-2 text-muted-foreground hover:text-white transition-colors self-start">
        <ChevronLeft className="w-5 h-5" /> Voltar
      </button>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Cover */}
        <div className="shrink-0 w-full md:w-52">
          {cover ? (
            <img src={cover} alt={title} className="w-full md:w-52 aspect-[2/3] object-cover rounded-xl border border-white/10" />
          ) : (
            <div className="w-full md:w-52 aspect-[2/3] bg-secondary/30 rounded-xl border border-white/10 flex items-center justify-center">
              <Film className="w-12 h-12 text-muted-foreground/40" />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col gap-3 flex-1 min-w-0">
          <h2 className="text-2xl md:text-3xl font-bold text-white leading-tight">{title}</h2>
          {jikanAnime?.title && jikanAnime.title !== title && (
            <p className="text-muted-foreground text-sm">{jikanAnime.title}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {jikanAnime?.score && (
              <Badge variant="outline" className="gap-1 border-yellow-500/50 text-yellow-400">
                <Star className="w-3 h-3 fill-yellow-400" />{jikanAnime.score.toFixed(1)}
              </Badge>
            )}
            {jikanAnime?.type && <Badge variant="outline" className="border-primary/40 text-primary">{jikanAnime.type}</Badge>}
            {jikanAnime?.status && <Badge variant="outline" className="border-green-500/40 text-green-400">{jikanAnime.status}</Badge>}
            {jikanAnime?.year && <Badge variant="outline" className="border-white/20 text-muted-foreground">{jikanAnime.year}</Badge>}
          </div>

          {jikanAnime?.genres && jikanAnime.genres.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {jikanAnime.genres.map(g => (
                <span key={g.name} className="text-xs px-2 py-0.5 rounded-full bg-secondary/50 text-muted-foreground border border-white/10">{g.name}</span>
              ))}
            </div>
          )}

          {jikanAnime?.synopsis && (
            <p className="text-sm text-muted-foreground leading-relaxed line-clamp-5 md:line-clamp-none">{jikanAnime.synopsis}</p>
          )}

          {/* Dub/Sub toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsDub(false)}
              className={cn("px-3 py-1.5 rounded-lg text-sm font-medium transition-all", !isDub ? "bg-purple-600 text-white" : "bg-secondary/40 text-muted-foreground hover:text-white")}
            >📺 Legendado (SUB)</button>
            <button
              onClick={() => setIsDub(true)}
              disabled={!dubData?.episodes?.length}
              className={cn("px-3 py-1.5 rounded-lg text-sm font-medium transition-all", isDub ? "bg-blue-600 text-white" : "bg-secondary/40 text-muted-foreground hover:text-white disabled:opacity-40")}
            >🎙️ Dublado (DUB)</button>
          </div>
        </div>
      </div>

      {/* Episodes */}
      <div>
        <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <List className="w-5 h-5 text-primary" />
          Episódios
          {episodes.length > 0 && <span className="text-muted-foreground text-sm font-normal">({episodes.length})</span>}
        </h3>

        {loading && (
          <div className="flex items-center gap-3 text-muted-foreground py-8 justify-center">
            <Loader2 className="w-5 h-5 animate-spin" /> Carregando episódios...
          </div>
        )}

        {error && !loading && (
          <div className="flex items-center gap-3 text-red-400 py-4">
            <AlertCircle className="w-5 h-5" />
            <p className="text-sm">Erro ao carregar episódios. Anime pode não estar disponível nesta fonte.</p>
          </div>
        )}

        {!loading && episodes.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
            {episodes.map((ep, idx) => (
              <motion.button
                key={ep.id}
                whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                onClick={() => onPlay(ep.id, ep.title ? `Ep ${ep.number} - ${ep.title}` : `Episódio ${ep.number}`, idx)}
                className="aspect-square rounded-lg bg-secondary/40 border border-white/10 hover:border-primary/50 hover:bg-primary/10 transition-all flex flex-col items-center justify-center gap-1 text-center p-2"
              >
                <Play className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold text-white">{ep.number}</span>
              </motion.button>
            ))}
          </div>
        )}

        {!loading && !error && episodes.length === 0 && consumetId && (
          <p className="text-muted-foreground text-sm py-4">Nenhum episódio encontrado para essa fonte.</p>
        )}
      </div>
    </div>
  );
}

// ─── AnimeGrid ────────────────────────────────────────────────────────────────

function AnimeGrid({ items, onSelect, loading, isDub }: { items: any[]; onSelect: (a: any) => void; loading?: boolean; isDub?: boolean }) {
  if (loading) return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3">
      {Array.from({ length: 14 }).map((_, i) => (
        <div key={i} className="aspect-[2/3] rounded-lg bg-secondary/30 animate-pulse" />
      ))}
    </div>
  );

  if (!items.length) return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
      <Film className="w-12 h-12 opacity-30" />
      <p>Nenhum anime encontrado</p>
    </div>
  );

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-3">
      {items.map((a, i) => (
        <AnimeCard key={a.mal_id || a.id || i} anime={a} onSelect={onSelect} isDub={isDub} />
      ))}
    </div>
  );
}

// ─── AnimePage (main) ─────────────────────────────────────────────────────────

type BrowseTab = "popular" | "airing" | "season" | "dubbed" | "movies" | "buscar";

interface PlayerState {
  episodeId: string;
  episodeTitle: string;
  episodeIdx: number;
  consumetInfo: ConsumetAnime;
}

export default function AnimePage() {
  const [browseTab, setBrowseTab] = useState<BrowseTab>("popular");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [isDub, setIsDub] = useState(true);

  const [selectedJikan, setSelectedJikan] = useState<JikanAnime | null>(null);
  const [selectedConsumetId, setSelectedConsumetId] = useState<string | null>(null);
  const [playerState, setPlayerState] = useState<PlayerState | null>(null);
  const { data: consumetForPlayer } = useAnimeInfo(playerState ? null : selectedConsumetId);

  const { data: popular, loading: popularLoading } = useTrending("bypopularity");
  const { data: airing, loading: airingLoading } = useTrending("airing");
  const { data: seasonal, loading: seasonalLoading } = useSeasonal();
  const { data: dubbed, loading: dubbedLoading } = useAnimeSearch("anime", true);
  const { data: movies, loading: moviesLoading } = useTrending("bypopularity");

  const searchDub = browseTab === "dubbed" || isDub;
  const { data: searchResults, loading: searchLoading } = useAnimeSearch(activeSearch, searchDub);

  const TABS: { id: BrowseTab; label: string; icon: React.ReactNode }[] = [
    { id: "popular", label: "Populares", icon: <Star className="w-3.5 h-3.5" /> },
    { id: "airing", label: "No Ar", icon: <Tv className="w-3.5 h-3.5" /> },
    { id: "season", label: "Temporada", icon: <Clock className="w-3.5 h-3.5" /> },
    { id: "dubbed", label: "Dublados", icon: <Subtitles className="w-3.5 h-3.5" /> },
    { id: "movies", label: "Filmes", icon: <Film className="w-3.5 h-3.5" /> },
    { id: "buscar", label: "Buscar", icon: <Search className="w-3.5 h-3.5" /> },
  ];

  const handleSelectAnime = async (anime: any) => {
    const jikanData = anime.mal_id ? anime as JikanAnime : null;
    setSelectedJikan(jikanData);

    const title = anime.title_english || anime.title || "";
    const q = isDub ? `${title} dub` : title;

    if (anime.id) {
      setSelectedConsumetId(anime.id);
    } else {
      try {
        const results = await apiFetch(`/api/anime/search?q=${encodeURIComponent(q)}&type=gogoanime`);
        const found = results.results?.[0];
        if (found) setSelectedConsumetId(found.id);
        else setSelectedConsumetId(null);
      } catch {
        setSelectedConsumetId(null);
      }
    }
  };

  const handlePlay = async (episodeId: string, episodeTitle: string, episodeIdx: number) => {
    if (!selectedConsumetId) return;
    try {
      const info = await apiFetch(`/api/anime/info/${encodeURIComponent(selectedConsumetId)}`);
      setPlayerState({ episodeId, episodeTitle, episodeIdx, consumetInfo: info });
    } catch (e) {
      console.error(e);
    }
  };

  const handleEpisodeNav = (dir: 1 | -1) => {
    if (!playerState) return;
    const eps = playerState.consumetInfo.episodes;
    const newIdx = playerState.episodeIdx + dir;
    if (newIdx < 0 || newIdx >= eps.length) return;
    const ep = eps[newIdx];
    setPlayerState(prev => prev ? {
      ...prev,
      episodeId: ep.id,
      episodeTitle: ep.title ? `Ep ${ep.number} - ${ep.title}` : `Episódio ${ep.number}`,
      episodeIdx: newIdx,
    } : null);
  };

  const { data: streamData, loading: streamLoading, error: streamError } = useStream(playerState?.episodeId || null);

  const currentItems = (() => {
    if (browseTab === "buscar") return searchResults;
    if (browseTab === "popular") return popular;
    if (browseTab === "airing") return airing;
    if (browseTab === "season") return seasonal;
    if (browseTab === "dubbed") return dubbed;
    if (browseTab === "movies") return movies.filter((a: any) => a.type === "Movie");
    return [];
  })();

  const currentLoading = browseTab === "popular" ? popularLoading : browseTab === "airing" ? airingLoading : browseTab === "season" ? seasonalLoading : browseTab === "dubbed" ? dubbedLoading : browseTab === "buscar" ? searchLoading : false;

  const animeTitle = selectedJikan?.title_english || selectedJikan?.title || "";

  return (
    <>
      {/* Player modal */}
      {playerState && streamData && (
        <VideoPlayer
          streamData={streamData}
          episodeTitle={playerState.episodeTitle}
          animeTitle={animeTitle}
          onClose={() => setPlayerState(null)}
          onPrev={() => handleEpisodeNav(-1)}
          onNext={() => handleEpisodeNav(1)}
          hasPrev={playerState.episodeIdx > 0}
          hasNext={playerState.episodeIdx < (playerState.consumetInfo.episodes.length - 1)}
        />
      )}
      {playerState && streamLoading && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center gap-4">
          <Loader2 className="w-14 h-14 text-primary animate-spin" />
          <p className="text-white text-lg">Carregando {playerState.episodeTitle}...</p>
          <Button variant="ghost" className="text-white/50" onClick={() => setPlayerState(null)}>Cancelar</Button>
        </div>
      )}
      {playerState && streamError && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center gap-4">
          <AlertCircle className="w-14 h-14 text-red-400" />
          <p className="text-white text-lg">Erro ao carregar o episódio</p>
          <p className="text-white/50 text-sm max-w-xs text-center">{streamError}</p>
          <Button variant="outline" onClick={() => setPlayerState(null)}>Voltar</Button>
        </div>
      )}

      <div className="space-y-5 pb-12">
        {/* Page header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-white font-title sao-title uppercase tracking-widest">Anime</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Dublado · Sem anúncios · Todas as temporadas</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">Modo:</span>
            <button onClick={() => setIsDub(false)} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium transition-all", !isDub ? "bg-purple-600 text-white" : "bg-secondary/40 text-muted-foreground hover:text-white")}>
              SUB
            </button>
            <button onClick={() => setIsDub(true)} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium transition-all", isDub ? "bg-blue-600 text-white" : "bg-secondary/40 text-muted-foreground hover:text-white")}>
              DUB
            </button>
          </div>
        </div>

        {/* Detail view */}
        <AnimatePresence mode="wait">
          {selectedConsumetId !== undefined && selectedJikan && !playerState ? (
            <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <AnimeDetail
                jikanAnime={selectedJikan}
                consumetId={selectedConsumetId}
                onBack={() => { setSelectedJikan(null); setSelectedConsumetId(undefined as any); }}
                onPlay={handlePlay}
              />
            </motion.div>
          ) : (
            <motion.div key="browse" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {/* Tabs */}
              <div className="flex gap-1 border-b border-white/10 overflow-x-auto scrollbar-none pb-px">
                {TABS.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => { setBrowseTab(tab.id); if (tab.id !== "buscar") setSearchQuery(""); }}
                    className={cn(
                      "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap",
                      browseTab === tab.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-white"
                    )}
                  >
                    {tab.icon} {tab.label}
                  </button>
                ))}
              </div>

              {/* Search bar */}
              {browseTab === "buscar" && (
                <div className="flex gap-2">
                  <Input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && setActiveSearch(searchQuery)}
                    placeholder="Buscar anime... (ex: Frieren, Naruto, One Piece)"
                    className="bg-secondary/40 border-white/20 text-white placeholder:text-muted-foreground/50"
                    autoFocus
                  />
                  <Button onClick={() => setActiveSearch(searchQuery)} className="gap-2">
                    <Search className="w-4 h-4" /> Buscar
                  </Button>
                </div>
              )}

              <AnimeGrid items={currentItems} onSelect={handleSelectAnime} loading={currentLoading} isDub={browseTab === "dubbed" || isDub} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
