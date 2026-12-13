import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  FolderTree,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Volume2,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { ProductSeries, TranscriptCue } from '../types';

interface Props {
  selectedTopId: string | null;
  selectedMidId: string | null;
  onChangeTopId: (id: string | null) => void;
  onChangeMidId: (id: string | null) => void;
  onSelectSeries: (seriesId: string) => void;
}

export const DashboardView: React.FC<Props> = ({
  selectedTopId,
  selectedMidId,
  onChangeTopId,
  onChangeMidId,
  onSelectSeries,
}) => {
  const { categories, middleGroups, seriesList, recentSeriesIds, isOnline, offlineReady } = useHub();
  const [query, setQuery] = useState('');
  const setSelectedTopId = onChangeTopId;
  const setSelectedMidId = onChangeMidId;
  const [bannerIdx, setBannerIdx] = useState(0);
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [hoverAudioKey, setHoverAudioKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const fmtTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const stopGroupAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setActiveAudioKey(null);
    setIsAudioPlaying(false);
    setAudioTime(0);
    setAudioDuration(0);
    setHoverAudioKey(null);
  };

  useEffect(() => {
    return () => stopGroupAudio();
  }, []);

  useEffect(() => {
    stopGroupAudio();
  }, [selectedTopId, selectedMidId]);

  const toggleGroupAudio = (key: string, url?: string) => {
    if (!url) return;
    if (activeAudioKey === key && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.play().then(() => setIsAudioPlaying(true)).catch(() => setIsAudioPlaying(false));
      } else {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      return;
    }
    stopGroupAudio();
    const audio = new Audio(url);
    audioRef.current = audio;
    setActiveAudioKey(key);
    setIsAudioPlaying(true);
    audio.onloadedmetadata = () => setAudioDuration(audio.duration || 0);
    audio.ontimeupdate = () => setAudioTime(audio.currentTime || 0);
    audio.onended = () => {
      setIsAudioPlaying(false);
      setAudioTime(0);
    };
    audio.onerror = () => {
      setIsAudioPlaying(false);
    };
    audio.play().catch(() => setIsAudioPlaying(false));
  };

  const seekAudioTo = (sec: number) => {
    const a = audioRef.current;
    if (!a) return;
    const maxD = a.duration || audioDuration || 0;
    const snapped = Math.max(0, Math.min(maxD, Math.round(sec / 10) * 10));
    a.currentTime = snapped;
    setAudioTime(snapped);
  };

  const seekAudioBy = (delta: number) => {
    const a = audioRef.current;
    if (!a) return;
    const maxD = a.duration || audioDuration || 0;
    const next = Math.max(0, Math.min(maxD, (a.currentTime || 0) + delta));
    a.currentTime = next;
    setAudioTime(next);
  };

  const renderHoverTranscript = (btnKey: string, cues?: TranscriptCue[], langLabel?: string) => {
    if (hoverAudioKey !== btnKey || !cues || cues.length === 0) return null;
    const anchor = activeAudioKey === btnKey ? audioTime : 0;
    const winStart = anchor <= 0 ? 0 : Math.max(0, anchor - 10);
    const winEnd = anchor <= 0 ? 20 : anchor + 10;
    const visibleCues = cues.filter((c) => c.end >= winStart && c.start <= winEnd).slice(0, 4);

    return (
      <div className="pointer-events-none absolute right-0 top-full mt-2 z-50 w-[min(90vw,28rem)] rounded-2xl bg-slate-950/95 text-white border border-sky-400/40 shadow-2xl p-3.5 text-left backdrop-blur-sm">
        <div className="flex items-center justify-between text-[11px] font-bold text-sky-300 border-b border-white/10 pb-1.5 mb-2">
          <span>{langLabel} • {anchor <= 0 ? 'Preview (00:00 ~ 00:20)' : `±10초 구간 (${fmtTime(winStart)} ~ ${fmtTime(winEnd)})`}</span>
          <span className="text-slate-400">{fmtTime(anchor)}</span>
        </div>
        <div className="space-y-1.5">
          {visibleCues.map((cue, i) => {
            const isActive = anchor > 0 ? anchor >= cue.start && anchor <= cue.end : i === 0;
            return (
              <div
                key={`${cue.start}-${i}`}
                className={`rounded-lg px-2.5 py-1.5 text-xs leading-relaxed transition ${
                  isActive
                    ? 'bg-sky-500/25 border border-sky-400/60 text-white font-semibold'
                    : 'text-slate-300'
                }`}
              >
                <span className="text-[10px] font-mono text-sky-300 mr-1.5">[{fmtTime(cue.start)}]</span>
                {cue.role === 'emphasis' && (
                  <span className="inline-block text-[10px] font-bold px-1.5 py-0.2 mr-1.5 rounded bg-amber-400/20 text-amber-300">
                    ★ 핵심
                  </span>
                )}
                <span>{cue.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderHeaderAudioButtons = (
    prefix: string,
    krUrl?: string,
    enUrl?: string,
    krCues?: TranscriptCue[],
    enCues?: TranscriptCue[]
  ) => {
    if (!krUrl && !enUrl) return null;
    const krKey = `${prefix}-kr`;
    const enKey = `${prefix}-en`;
    const krActive = activeAudioKey === krKey;
    const enActive = activeAudioKey === enKey;
    const showScrubber = krActive || enActive;
    const maxSec = Math.max(10, Math.ceil((audioDuration || 0) / 10) * 10);
    const tickCount = Math.min(40, Math.max(1, Math.floor(maxSec / 10)));

    return (
      <div className="flex flex-col items-stretch sm:items-end gap-2.5 shrink-0 w-full sm:w-auto">
        <div className="flex items-center justify-end gap-2 flex-wrap">
          {krUrl && (
            <div
              className="relative"
              onMouseEnter={() => setHoverAudioKey(krKey)}
              onMouseLeave={() => setHoverAudioKey(null)}
            >
              <button
                type="button"
                onClick={() => toggleGroupAudio(krKey, krUrl)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                  krActive
                    ? 'bg-sky-400 text-[#0f2942] border-sky-300 shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                }`}
              >
                {krActive ? (
                  isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span>{krActive ? (isAudioPlaying ? '일시정지 (KR)' : '계속재생 (KR)') : '국문 음성'}</span>
              </button>
              {renderHoverTranscript(krKey, krCues, '국문 내레이션')}
            </div>
          )}

          {enUrl && (
            <div
              className="relative"
              onMouseEnter={() => setHoverAudioKey(enKey)}
              onMouseLeave={() => setHoverAudioKey(null)}
            >
              <button
                type="button"
                onClick={() => toggleGroupAudio(enKey, enUrl)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                  enActive
                    ? 'bg-emerald-400 text-[#0f2942] border-emerald-300 shadow-sm'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                }`}
              >
                {enActive ? (
                  isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span>{enActive ? (isAudioPlaying ? 'Pause (EN)' : 'Resume (EN)') : 'EN Audio'}</span>
              </button>
              {renderHoverTranscript(enKey, enCues, 'English (2×: US-F + IN-M)')}
            </div>
          )}
        </div>

        {/* 10-second step seek bar directly below speaker buttons */}
        {showScrubber && (
          <div className="bg-white/10 border border-white/20 rounded-xl px-3 py-2 w-full sm:w-80 space-y-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => seekAudioBy(-10)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition shrink-0"
                title="10초 뒤로"
              >
                <RotateCcw className="w-3 h-3" /> 10s
              </button>

              <div className="relative flex-1 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={maxSec}
                  step={10}
                  value={Math.min(maxSec, audioTime)}
                  onChange={(e) => seekAudioTo(Number(e.target.value))}
                  aria-label="Audio 10-second timeline scrubber"
                  className="w-full accent-sky-400 cursor-pointer h-1.5 relative z-10"
                />
                {/* 10s interval visual tick marks */}
                <div className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 flex justify-between opacity-45">
                  {Array.from({ length: tickCount + 1 }).map((_, idx) => (
                    <span key={idx} className="w-px h-2 bg-white/70" />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => seekAudioBy(10)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition shrink-0"
                title="10초 앞으로"
              >
                10s <RotateCw className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-sky-200 px-0.5">
              <span>{krActive ? 'KR' : 'EN 2×'} • 10초 눈금</span>
              <span>
                {fmtTime(audioTime)} / {fmtTime(audioDuration)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const newReleases = useMemo(() => seriesList.filter((s) => s.isNew), [seriesList]);

  useEffect(() => {
    if (newReleases.length <= 1) return;
    const t = setInterval(() => setBannerIdx((i) => (i + 1) % newReleases.length), 5000);
    return () => clearInterval(t);
  }, [newReleases.length]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return seriesList.filter((s) => {
      const inName = s.name.toLowerCase().includes(q) || s.tagline.toLowerCase().includes(q);
      const inBullets = s.overviewBullets.some((b) => b.toLowerCase().includes(q));
      const inModels = s.models.some(
        (m) =>
          m.model.toLowerCase().includes(q) ||
          m.articleNo.toLowerCase().includes(q) ||
          m.keySpec.toLowerCase().includes(q)
      );
      return inName || inBullets || inModels;
    });
  }, [seriesList, query]);

  const recentSeries = useMemo(
    () =>
      recentSeriesIds
        .map((id) => seriesList.find((s) => s.id === id))
        .filter((s): s is ProductSeries => Boolean(s)),
    [recentSeriesIds, seriesList]
  );

  const selectedTop = categories.find((c) => c.id === selectedTopId) || null;
  const visibleMids = useMemo(
    () => middleGroups.filter((m) => m.categoryId === selectedTopId),
    [middleGroups, selectedTopId]
  );
  const selectedMid = middleGroups.find((m) => m.id === selectedMidId) || null;
  const visibleSubs = useMemo(
    () => seriesList.filter((s) => s.middleGroupId === selectedMidId),
    [seriesList, selectedMidId]
  );

  const activeBanner = newReleases[bannerIdx % Math.max(1, newReleases.length)];

  return (
    <div className="space-y-6">
      {/* Search Bar & Offline Status */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Quick Product Lookup</h2>
            <p className="text-sm text-slate-500">
              Search by Model Name, Article No. (e.g., DH.HtpD0165), or Keyword
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {!isOnline ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                <WifiOff className="w-3.5 h-3.5" /> Offline Mode (Cached)
              </span>
            ) : offlineReady ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Offline Ready
              </span>
            ) : null}
          </div>
        </div>

        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search HP-D165, MSH500, OVS-G30, Fre400-E95, Kern ABP, DH.WHP01500..."
            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-base focus:bg-white focus:ring-2 focus:ring-sky-500 outline-none"
          />
        </div>
      </div>

      {/* Search Results Mode */}
      {query.trim() ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800">
              Search Results ({searchResults.length})
            </h3>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-sm font-semibold text-sky-700 hover:underline"
            >
              Clear Search
            </button>
          </div>
          {searchResults.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-base text-slate-500">
              No matching equipment found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {searchResults.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSeries(s.id)}
                  className="text-left bg-white border border-slate-200 hover:border-sky-500 rounded-2xl p-4 shadow-xs hover:shadow-md transition flex items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <h4 className="text-base font-bold text-slate-900">{s.name}</h4>
                    <p className="text-sm text-slate-500 line-clamp-1">{s.tagline}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {s.models.slice(0, 2).map((m, idx) => (
                        <span key={idx} className="text-xs px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-mono">
                          {m.model}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Level 1: Landing Page (13 Top Product Group Buttons) */}
          {!selectedTop && (
            <>
              {activeBanner && (
                <div
                  onClick={() => onSelectSeries(activeBanner.id)}
                  className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#0f2942] via-[#173d61] to-[#1d4e78] text-white p-5 sm:p-6 shadow-md hover:shadow-lg transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-400/20 text-sky-200">
                        <Sparkles className="w-3.5 h-3.5" /> New Training Highlight ({bannerIdx + 1}/{newReleases.length})
                      </span>
                      <h3 className="text-xl sm:text-2xl font-bold leading-snug">{activeBanner.name}</h3>
                      <p className="text-sm text-slate-200">{activeBanner.tagline}</p>
                    </div>
                    <div className="hidden sm:flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 text-sm font-semibold shrink-0">
                      <PlayCircle className="w-4 h-4" /> Study Now
                    </div>
                  </div>
                  <div className="flex gap-1.5 mt-4">
                    {newReleases.map((item, i) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBannerIdx(i);
                        }}
                        className={`h-1.5 rounded-full transition-all ${
                          i === bannerIdx ? 'w-8 bg-sky-300' : 'w-2.5 bg-white/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                  <FolderTree className="w-5 h-5 text-sky-700" />
                  13 Equipment Product Groups (Select a Category)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {categories
                    .slice()
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((cat, idx) => {
                      const midCount = middleGroups.filter((m) => m.categoryId === cat.id).length;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setSelectedTopId(cat.id);
                            setSelectedMidId(null);
                          }}
                          className="text-left bg-white border-2 border-slate-200 hover:border-sky-600 hover:bg-sky-50/40 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition flex items-center justify-between gap-3 group"
                        >
                          <div className="space-y-1 min-w-0">
                            <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#0f2942] text-white">
                              Group {idx + 1}
                            </span>
                            <h4 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-sky-900">
                              {cat.name}
                            </h4>
                            <p className="text-sm text-slate-600 line-clamp-2">{cat.description}</p>
                            <div className="text-xs font-semibold text-sky-700 pt-1">
                              {midCount} Sub-Categories →
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-sky-700 shrink-0" />
                        </button>
                      );
                    })}
                </div>
              </div>

              {recentSeries.length > 0 && (
                <div>
                  <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5 mb-2.5">
                    <Clock className="w-4 h-4 text-sky-700" /> Recently Viewed Equipment
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {recentSeries.slice(0, 3).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectSeries(s.id)}
                        className="text-left bg-white border border-slate-200 hover:border-sky-400 rounded-xl p-4 transition shadow-xs"
                      >
                        <div className="text-sm font-bold text-slate-900 line-clamp-1">{s.name}</div>
                        <div className="text-xs text-slate-500 line-clamp-1 mt-1">{s.tagline}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Level 2: Middle Group Buttons */}
          {selectedTop && !selectedMid && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTopId(null);
                    setSelectedMidId(null);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-sm font-bold text-slate-800 transition"
                >
                  <ArrowLeft className="w-4 h-4" /> Back to All 13 Product Groups
                </button>
                <span className="text-xs font-semibold text-slate-500">
                  {selectedTop.name}
                </span>
              </div>

              <div className="bg-[#0f2942] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300">Step 2 • Middle Group</div>
                  <h3 className="text-xl sm:text-2xl font-bold mt-1">{selectedTop.name}</h3>
                  <p className="text-sm text-slate-200 mt-1">{selectedTop.description}</p>
                </div>
                {renderHeaderAudioButtons(
                  `top-${selectedTop.id}`,
                  selectedTop.audioKrUrl,
                  selectedTop.audioEnUrl,
                  selectedTop.krCues,
                  selectedTop.enCues
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleMids.map((mid) => {
                  const subCount = seriesList.filter((s) => s.middleGroupId === mid.id).length;
                  const thumb = mid.images?.[0]?.url;
                  return (
                    <button
                      key={mid.id}
                      type="button"
                      onClick={() => setSelectedMidId(mid.id)}
                      className="text-left bg-white border-2 border-slate-200 hover:border-sky-600 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between group"
                    >
                      {thumb && (
                        <div className="h-44 bg-white border-b border-slate-100 flex items-center justify-center p-3">
                          <img src={thumb} alt={mid.name} className="max-h-full max-w-full object-contain" />
                        </div>
                      )}
                      <div className="p-4 sm:p-5 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-sky-800">
                            {mid.name}
                          </h4>
                          <p className="text-sm text-slate-600 mt-1">{mid.description}</p>
                        </div>
                        <div className="flex items-center justify-between pt-3 text-sm font-bold text-sky-700">
                          <span>{subCount} Product Lineup{subCount > 1 ? 's' : ''}</span>
                          <ChevronRight className="w-5 h-5" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Level 3: Subgroup Buttons */}
          {selectedTop && selectedMid && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMidId(null)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-sm font-bold text-slate-800 transition"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to {selectedTop.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTopId(null);
                      setSelectedMidId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700 transition"
                  >
                    All 13 Groups
                  </button>
                </div>
              </div>

              <div className="bg-gradient-to-r from-[#0f2942] to-[#1c4b75] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Step 3 • {selectedTop.name} › {selectedMid.name}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold mt-1">{selectedMid.name}</h3>
                  <p className="text-sm text-slate-200 mt-1">{selectedMid.description}</p>
                </div>
                {renderHeaderAudioButtons(
                  `mid-${selectedMid.id}`,
                  selectedMid.audioKrUrl,
                  selectedMid.audioEnUrl,
                  selectedMid.krCues,
                  selectedMid.enCues
                )}
              </div>

              <div className="space-y-3.5">
                {visibleSubs.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectSeries(s.id)}
                    className="w-full text-left bg-white border-2 border-slate-200 hover:border-sky-600 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {s.isNew && (
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-sky-100 text-sky-700">
                            NEW
                          </span>
                        )}
                        {s.videoUrl && (
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700">
                            YouTube Video Included
                          </span>
                        )}
                      </div>
                      <h4 className="text-lg font-bold text-slate-900">{s.name}</h4>
                      <p className="text-sm text-slate-600">{s.tagline}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {s.models.map((m, idx) => (
                          <span key={idx} className="text-xs px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 font-mono">
                            {m.model}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight className="w-6 h-6 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
