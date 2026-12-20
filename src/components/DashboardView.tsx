import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  FolderTree,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Square,
  Volume2,
  WifiOff,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { ProductSeries, TranscriptCue } from '../types';
import companyIntroData from '../data/companyIntro.json';

export interface GroupAudioStatus {
  label: string;
  isPlaying: boolean;
  chainPending: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
}

interface Props {
  selectedTopId: string | null;
  selectedMidId: string | null;
  onChangeTopId: (id: string | null) => void;
  onChangeMidId: (id: string | null) => void;
  onSelectSeries: (seriesId: string) => void;
  onAudioStatusChange?: (status: GroupAudioStatus | null) => void;
}

const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export const DashboardView: React.FC<Props> = ({
  selectedTopId,
  selectedMidId,
  onChangeTopId,
  onChangeMidId,
  onSelectSeries,
  onAudioStatusChange,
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
  const [mobileCaptionOpen, setMobileCaptionOpen] = useState(false);
  const [introHoverCC, setIntroHoverCC] = useState(false);
  const [introCCOpen, setIntroCCOpen] = useState(false);
  const [step2AutoPending, setStep2AutoPending] = useState(false);
  const [step2ChainPending, setStep2ChainPending] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioKeyRef = useRef<string | null>(null);
  activeAudioKeyRef.current = activeAudioKey;
  const step2AutoPendingRef = useRef(false);
  step2AutoPendingRef.current = step2AutoPending;
  const step2ChainPendingRef = useRef(false);
  step2ChainPendingRef.current = step2ChainPending;
  const prevTopIdRef = useRef<string | null>(selectedTopId);
  const prevMidIdRef = useRef<string | null>(selectedMidId);
  const step2AutoTimerRef = useRef<number | null>(null);
  const chainTimerRef = useRef<number | null>(null);
  const enChainNextRef = useRef<{ key: string; url: string; delayMs?: number } | null>(null);
  const bannerTouchStartXRef = useRef<number | null>(null);
  const bannerSwipedRef = useRef(false);

  const trackBarRef = useRef<HTMLDivElement | null>(null);
  const draggingTrackRef = useRef(false);
  const introBarRef = useRef<HTMLDivElement | null>(null);
  const draggingIntroRef = useRef(false);

  const fmtTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  };

  const clearStep2AutoTimer = () => {
    if (step2AutoTimerRef.current !== null) {
      window.clearTimeout(step2AutoTimerRef.current);
      step2AutoTimerRef.current = null;
    }
    setStep2AutoPending(false);
  };

  const clearChainTimer = () => {
    if (chainTimerRef.current !== null) {
      window.clearTimeout(chainTimerRef.current);
      chainTimerRef.current = null;
    }
    setStep2ChainPending(false);
  };

  const unlockMobileAudio = () => {
    try {
      let a = audioRef.current;
      if (!a) {
        a = new Audio();
        audioRef.current = a;
      }
      if (a.paused && !activeAudioKeyRef.current) {
        a.src = SILENT_WAV;
        const p = a.play();
        if (p) {
          p.then(() => {
            if (!activeAudioKeyRef.current) {
              a!.pause();
            }
          }).catch(() => {});
        }
      }
    } catch {
      // ignore unlock errors
    }
  };

  const stopGroupAudio = () => {
    clearStep2AutoTimer();
    clearChainTimer();
    enChainNextRef.current = null;
    if (audioRef.current && audioRef.current.src !== SILENT_WAV) {
      audioRef.current.onloadedmetadata = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // ignore if empty
      }
    }
    draggingTrackRef.current = false;
    draggingIntroRef.current = false;
    setActiveAudioKey(null);
    setIsAudioPlaying(false);
    setAudioBlocked(false);
    setAudioTime(0);
    setAudioDuration(0);
    setHoverAudioKey(null);
  };

  const startGroupAudio = (
    key: string,
    url?: string,
    nextChain?: { key: string; url: string; delayMs?: number }
  ) => {
    if (!url) return;
    stopGroupAudio();
    enChainNextRef.current = nextChain || null;
    const audio = audioRef.current || new Audio();
    audioRef.current = audio;
    audio.src = url;
    audio.load();
    activeAudioKeyRef.current = key;
    setActiveAudioKey(key);
    setAudioBlocked(false);
    setIsAudioPlaying(true);
    audio.onloadedmetadata = () => setAudioDuration(audio.duration || 0);
    audio.ontimeupdate = () => setAudioTime(audio.currentTime || 0);
    audio.onended = () => {
      const next = enChainNextRef.current;
      if (next) {
        enChainNextRef.current = null;
        const waitMs = next.delayMs ?? 0;
        if (waitMs > 0) {
          setIsAudioPlaying(false);
          setAudioTime(0);
          setStep2ChainPending(true);
          chainTimerRef.current = window.setTimeout(() => {
            chainTimerRef.current = null;
            setStep2ChainPending(false);
            startGroupAudio(next.key, next.url);
          }, waitMs);
          return;
        }
        startGroupAudio(next.key, next.url);
        return;
      }
      activeAudioKeyRef.current = null;
      setActiveAudioKey(null);
      setIsAudioPlaying(false);
      setAudioTime(0);
    };
    audio.onerror = () => {
      enChainNextRef.current = null;
      clearChainTimer();
      setIsAudioPlaying(false);
    };
    audio.play().catch(() => {
      setIsAudioPlaying(false);
      setAudioBlocked(true);
    });
  };

  useEffect(() => {
    return () => {
      onAudioStatusChange?.(null);
      stopGroupAudio();
    };
  }, []);

  useEffect(() => {
    const prevTopId = prevTopIdRef.current;
    const prevMidId = prevMidIdRef.current;
    prevTopIdRef.current = selectedTopId;
    prevMidIdRef.current = selectedMidId;

    const top = categories.find((c) => c.id === selectedTopId) || null;
    const mid = middleGroups.find((m) => m.id === selectedMidId) || null;
    const midHasOwnAudio = Boolean(
      mid && (mid.audioKrUrl || mid.audioEnUrl || mid.audioEnInUrl)
    );
    const sameTop = prevTopId === selectedTopId && Boolean(top);
    const curKey = activeAudioKeyRef.current || '';
    const isThisTopAudioRunning =
      Boolean(top) &&
      (curKey.startsWith(`top-${top!.id}-`) ||
        step2ChainPendingRef.current ||
        step2AutoPendingRef.current);

    // 1) For the 12 groups WITHOUT Step 3 audio, keep running Step 2 audio when entering Step 3
    if (sameTop && !prevMidId && mid && !midHasOwnAudio) {
      if (isThisTopAudioRunning) {
        return;
      }
      return;
    }

    // 2) Returning Step 3 -> Step 2 in same group when Step 2 audio is STILL playing: don't interrupt
    if (sameTop && prevMidId && !mid && isThisTopAudioRunning && curKey.startsWith(`top-${top!.id}-`)) {
      return;
    }

    // 3) Otherwise reset previous audio and trigger Step 2 2s auto-play (US Female -> 2s -> Indian Male)
    stopGroupAudio();
    if (top && !mid && !query.trim() && top.audioEnUrl) {
      setStep2AutoPending(true);
      const enUrl = top.audioEnUrl;
      const enInUrl = top.audioEnInUrl;
      const usKey = `top-${top.id}-us`;
      const inKey = `top-${top.id}-in`;
      step2AutoTimerRef.current = window.setTimeout(() => {
        step2AutoTimerRef.current = null;
        setStep2AutoPending(false);
        startGroupAudio(
          usKey,
          enUrl,
          enInUrl ? { key: inKey, url: enInUrl, delayMs: 2000 } : undefined
        );
      }, 2000);
    }
  }, [selectedTopId, selectedMidId]);

  // Report persistent group audio bar state for ProductStudyView (Step 4)
  useEffect(() => {
    if (!onAudioStatusChange) return;
    if (!activeAudioKey && !step2ChainPending) {
      onAudioStatusChange(null);
      return;
    }
    let label = 'Audio Playing';
    if (activeAudioKey?.startsWith('mid-')) {
      const midId = activeAudioKey.replace(/^mid-/, '').replace(/-(kr|us|in)$/, '');
      const midObj = middleGroups.find((m) => m.id === midId);
      const accent = activeAudioKey.endsWith('-kr')
        ? 'KR'
        : activeAudioKey.endsWith('-in')
        ? 'EN(IN)'
        : 'EN(US)';
      label = `${midObj?.name || 'Step 3 Audio'} • ${accent}`;
    } else if (activeAudioKey?.startsWith('top-')) {
      const topId = activeAudioKey.replace(/^top-/, '').replace(/-(kr|us|in)$/, '');
      const topObj = categories.find((c) => c.id === topId);
      const accent = activeAudioKey.endsWith('-kr')
        ? 'KR'
        : activeAudioKey.endsWith('-in')
        ? 'EN(IN)'
        : 'EN(US)';
      label = `${topObj?.name || 'Step 2 Audio'} • ${accent}`;
    } else if (activeAudioKey?.startsWith('company-intro-')) {
      const accent = activeAudioKey.endsWith('-in') ? 'EN(IN)' : 'EN(US)';
      label = `Company 3 min. Intro • ${accent}`;
    } else if (step2ChainPending) {
      label = 'EN(IN) 음성 연결 중';
    }
    onAudioStatusChange({
      label,
      isPlaying: isAudioPlaying,
      chainPending: step2ChainPending,
      onTogglePlay: () => {
        const a = audioRef.current;
        if (!a) return;
        if (a.paused) {
          a.play().then(() => setIsAudioPlaying(true)).catch(() => setIsAudioPlaying(false));
        } else {
          a.pause();
          setIsAudioPlaying(false);
        }
      },
      onStop: () => stopGroupAudio(),
    });
  }, [activeAudioKey, isAudioPlaying, step2ChainPending, middleGroups, categories, onAudioStatusChange]);

  const toggleGroupAudio = (key: string, url?: string) => {
    if (!url) return;
    clearStep2AutoTimer();
    clearChainTimer();
    if (activeAudioKey === key && audioRef.current) {
      if (audioRef.current.paused) {
        setAudioBlocked(false);
        audioRef.current.play().then(() => setIsAudioPlaying(true)).catch(() => {
          setIsAudioPlaying(false);
          setAudioBlocked(true);
        });
      } else {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      return;
    }
    startGroupAudio(key, url);
  };

  const toggleMobileCombinedEn = (prefix: string, enUsUrl?: string, enInUrl?: string) => {
    clearStep2AutoTimer();
    if (step2ChainPending && enInUrl) {
      clearChainTimer();
      startGroupAudio(`${prefix}-in`, enInUrl);
      return;
    }
    const usKey = `${prefix}-us`;
    const inKey = `${prefix}-in`;
    if ((activeAudioKey === usKey || activeAudioKey === inKey) && audioRef.current) {
      if (audioRef.current.paused) {
        setAudioBlocked(false);
        audioRef.current.play().then(() => setIsAudioPlaying(true)).catch(() => {
          setIsAudioPlaying(false);
          setAudioBlocked(true);
        });
      } else {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      return;
    }
    if (enUsUrl) {
      startGroupAudio(
        usKey,
        enUsUrl,
        enInUrl ? { key: inKey, url: enInUrl, delayMs: 2000 } : undefined
      );
    } else if (enInUrl) {
      startGroupAudio(inKey, enInUrl);
    }
  };

  const seekAudioExact = (sec: number) => {
    const a = audioRef.current;
    if (!a) return;
    const maxD = a.duration || audioDuration || 0;
    const clamped = Math.max(0, Math.min(maxD, sec));
    a.currentTime = clamped;
    setAudioTime(clamped);
  };

  const seekAudioBy = (delta: number) => {
    const a = audioRef.current;
    if (!a) return;
    seekAudioExact((a.currentTime || 0) + delta);
  };

  const handleBarPointer = (clientX: number) => {
    const bar = trackBarRef.current;
    const maxD = audioRef.current?.duration || audioDuration || 0;
    if (!bar || maxD <= 0) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekAudioExact(ratio * maxD);
  };

  const renderTranscriptBox = (
    btnKey: string,
    cues?: TranscriptCue[],
    langLabel?: string,
    mode: 'popup' | 'inline' = 'popup'
  ) => {
    if (!cues || cues.length === 0) return null;
    const anchor = activeAudioKey === btnKey ? audioTime : 0;
    const winStart = anchor <= 0 ? 0 : Math.max(0, anchor - 10);
    const winEnd = anchor <= 0 ? 20 : anchor + 10;
    const visibleCues = cues.filter((c) => c.end >= winStart && c.start <= winEnd).slice(0, 4);

    const boxCls =
      mode === 'popup'
        ? 'pointer-events-none hidden sm:block absolute right-0 top-full mt-2 z-50 w-[min(calc(100vw-2rem),28rem)] rounded-2xl bg-slate-950/95 text-white border border-sky-400/40 shadow-2xl p-3.5 text-left backdrop-blur-sm'
        : 'sm:hidden w-full rounded-xl bg-slate-950/95 text-white border border-sky-400/40 shadow-lg p-3 text-left';

    return (
      <div className={boxCls}>
        <div className="flex items-center justify-between text-[11px] font-bold text-sky-300 border-b border-white/10 pb-1.5 mb-2">
          <span>{langLabel} • {anchor <= 0 ? 'Preview (0:00 ~ 0:20)' : `±10초 구간 (${fmtTime(winStart)} ~ ${fmtTime(winEnd)})`}</span>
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
    enUsUrl?: string,
    enInUrl?: string,
    krCues?: TranscriptCue[],
    enUsCues?: TranscriptCue[],
    enInCues?: TranscriptCue[]
  ) => {
    const tracks = [
      { key: `${prefix}-kr`, url: krUrl, cues: krCues, idle: 'KR', active: 'KR', badge: '국문 음성', hover: '국문 내레이션', tone: 'sky' },
      { key: `${prefix}-us`, url: enUsUrl, cues: enUsCues, idle: 'EN(US)', active: 'EN(US)', badge: 'EN • US Female', hover: 'English (US Female)', tone: 'emerald' },
      { key: `${prefix}-in`, url: enInUrl, cues: enInCues, idle: 'EN(IN)', active: 'EN(IN)', badge: 'EN • Indian Male', hover: 'English (Indian Male)', tone: 'teal' },
    ].filter((t) => Boolean(t.url));

    if (tracks.length === 0) return null;
    const activeTrack = tracks.find((t) => t.key === activeAudioKey) || null;
    const hoveredTrack = tracks.find((t) => t.key === hoverAudioKey) || null;
    const mobileCaptionTrack = activeTrack || tracks[0];
    const hasEn = Boolean(enUsUrl || enInUrl);
    const isMobileEnActive = activeAudioKey === `${prefix}-us` || activeAudioKey === `${prefix}-in`;
    const isKrActive = activeAudioKey === `${prefix}-kr`;
    const progressPct = audioDuration > 0 ? Math.min(100, Math.max(0, (audioTime / audioDuration) * 100)) : 0;
    const tickCount = audioDuration > 0 ? Math.min(36, Math.max(1, Math.floor(audioDuration / 10))) : 12;

    return (
      <div className="relative flex flex-col items-stretch sm:items-end gap-2.5 shrink-0 w-full sm:w-auto">
        {/* Desktop (PC): KR · EN(US) · EN(IN) + 멈춤 + right-aligned hover caption */}
        <div className="hidden sm:flex items-center justify-end gap-2 flex-wrap">
          {tracks.map((tr) => {
            const isActive = activeAudioKey === tr.key;
            const activeCls =
              tr.tone === 'sky'
                ? 'bg-sky-400 text-[#0f2942] border-sky-300 shadow-sm'
                : 'bg-emerald-400 text-[#0f2942] border-emerald-300 shadow-sm';
            return (
              <div
                key={tr.key}
                onMouseEnter={() => setHoverAudioKey(tr.key)}
                onMouseLeave={() => setHoverAudioKey(null)}
              >
                <button
                  type="button"
                  onClick={() => toggleGroupAudio(tr.key, tr.url)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                    isActive ? activeCls : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                  }`}
                >
                  {isActive ? (
                    isAudioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  <span>{isActive ? tr.active : tr.idle}</span>
                </button>
              </div>
            );
          })}
          {(activeTrack || step2ChainPending || (prefix.startsWith('top-') && step2AutoPending)) && (
            <button
              type="button"
              onClick={stopGroupAudio}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-rose-300/60 bg-rose-500/85 hover:bg-rose-500 text-white transition shadow-xs"
              title="음성 정지"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>멈춤</span>
            </button>
          )}
        </div>
        {hoveredTrack && renderTranscriptBox(hoveredTrack.key, hoveredTrack.cues, hoveredTrack.hover, 'popup')}

        {/* Mobile: single-row [KR] · [EN (US→IN)] · [자막] + [멈춤] */}
        <div className="flex sm:hidden items-center justify-end gap-1.5 flex-wrap">
          {krUrl && (
            <button
              type="button"
              onClick={() => toggleGroupAudio(`${prefix}-kr`, krUrl)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                isKrActive
                  ? 'bg-sky-400 text-[#0f2942] border-sky-300 shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
              }`}
            >
              {isKrActive ? (
                isAudioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>KR</span>
            </button>
          )}
          {hasEn && (
            <button
              type="button"
              onClick={() => toggleMobileCombinedEn(prefix, enUsUrl, enInUrl)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                isMobileEnActive
                  ? 'bg-emerald-400 text-[#0f2942] border-emerald-300 shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
              }`}
              title="EN(US) 1회 후 2초 뒤 EN(IN) 1회 연속 재생"
            >
              {isMobileEnActive ? (
                isAudioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span>
                {activeAudioKey === `${prefix}-us`
                  ? 'EN (US)'
                  : activeAudioKey === `${prefix}-in`
                  ? 'EN (IN)'
                  : 'EN'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileCaptionOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              mobileCaptionOpen
                ? 'bg-amber-400 text-[#0f2942] border-amber-300 shadow-sm'
                : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>자막</span>
          </button>
          {(activeTrack || step2ChainPending || (prefix.startsWith('top-') && step2AutoPending)) && (
            <button
              type="button"
              onClick={stopGroupAudio}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-rose-300/60 bg-rose-500/85 hover:bg-rose-500 text-white transition shadow-xs"
              title="음성 정지"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>멈춤</span>
            </button>
          )}
        </div>

        {prefix.startsWith('top-') && step2AutoPending && !activeTrack && (
          <div className="text-[11px] font-semibold text-emerald-300 text-right">
            2초 후 EN(US) → EN(IN) 연속 자동 재생…
          </div>
        )}

        {step2ChainPending && (
          <div className="text-[11px] font-semibold text-emerald-300 text-right">
            2초 후 EN(IN) 이어서 재생…
          </div>
        )}

        {audioBlocked && activeTrack && (
          <div className="text-[11px] font-semibold text-amber-300 text-right">
            브라우저 자동재생 제한: 위 재생 버튼을 한 번 눌러 시작하세요
          </div>
        )}

        {/* Clickable full-range (0:00 ~ end) progress bar + 뒤로 / 앞으로 buttons */}
        {activeTrack && (
          <div className="bg-white/10 border border-white/20 rounded-xl px-3 py-2.5 w-full sm:w-96 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-sky-200">
              <span className="font-sans font-bold text-white">{activeTrack.badge}</span>
              <span>
                현재 <strong className="text-white">{fmtTime(audioTime)}</strong> | 전체 0:00 ~ {fmtTime(audioDuration)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => seekAudioBy(-10)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition shrink-0"
                title="10초 뒤로"
              >
                <RotateCcw className="w-3 h-3" /> 뒤로
              </button>

              <div
                ref={trackBarRef}
                role="slider"
                tabIndex={0}
                aria-label="전체 음성 구간 이동 바"
                aria-valuemin={0}
                aria-valuemax={Math.floor(audioDuration)}
                aria-valuenow={Math.floor(audioTime)}
                onPointerDown={(e) => {
                  draggingTrackRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleBarPointer(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (draggingTrackRef.current) handleBarPointer(e.clientX);
                }}
                onPointerUp={() => {
                  draggingTrackRef.current = false;
                }}
                className="relative flex-1 h-6 flex items-center cursor-pointer select-none touch-none"
              >
                <div className="w-full h-2.5 rounded-full bg-white/20 relative overflow-hidden">
                  <div
                    className={`h-full rounded-full ${activeTrack.tone === 'sky' ? 'bg-sky-400' : 'bg-emerald-400'}`}
                    style={{ width: `${progressPct}%` }}
                  />
                  {/* 10s visual markers across 0:00 ~ duration */}
                  <div className="pointer-events-none absolute inset-0 flex justify-between px-0.5 opacity-45">
                    {Array.from({ length: tickCount + 1 }).map((_, idx) => (
                      <span key={idx} className="w-px h-full bg-white/60" />
                    ))}
                  </div>
                </div>
                <div
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white shadow border-2 border-sky-500"
                  style={{ left: `${progressPct}%` }}
                />
              </div>

              <button
                type="button"
                onClick={() => seekAudioBy(10)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition shrink-0"
                title="10초 앞으로"
              >
                앞으로 <RotateCw className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {mobileCaptionOpen &&
          mobileCaptionTrack &&
          renderTranscriptBox(
            mobileCaptionTrack.key,
            mobileCaptionTrack.cues,
            mobileCaptionTrack.hover,
            'inline'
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

  const introCuesUs = companyIntroData.enCues as TranscriptCue[];
  const introCuesIn = companyIntroData.enInCues as TranscriptCue[];
  const isIntroUsActive = activeAudioKey === 'company-intro-us';
  const isIntroInActive = activeAudioKey === 'company-intro-in';
  const isIntroActive = isIntroUsActive || isIntroInActive;
  const activeIntroCues = isIntroInActive ? introCuesIn : introCuesUs;
  const activeIntroTotalDur = isIntroActive
    ? audioDuration || (isIntroInActive ? companyIntroData.enInDurationSec : companyIntroData.enDurationSec)
    : companyIntroData.enDurationSec;
  const introBucketAnchor = isIntroActive ? audioTime : 0;
  const introBucketStart = Math.floor(introBucketAnchor / 30) * 30;
  const introBucketEnd = Math.min(Math.ceil(activeIntroTotalDur), introBucketStart + 30);
  const introBucketCues = activeIntroCues.filter(
    (c) => c.end > introBucketStart && c.start < introBucketEnd
  );
  const introProgressPct =
    activeIntroTotalDur > 0 && isIntroActive
      ? Math.min(100, Math.max(0, (audioTime / activeIntroTotalDur) * 100))
      : 0;

  const handleIntroBarPointer = (clientX: number) => {
    const bar = introBarRef.current;
    const maxD = audioRef.current?.duration || activeIntroTotalDur || 0;
    if (!bar || maxD <= 0) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekAudioExact(ratio * maxD);
  };

  const toggleCompanyIntroAudio = () => {
    clearStep2AutoTimer();
    if (isIntroActive && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.play().then(() => setIsAudioPlaying(true)).catch(() => setIsAudioPlaying(false));
      } else {
        audioRef.current.pause();
        setIsAudioPlaying(false);
      }
      return;
    }
    startGroupAudio('company-intro-us', companyIntroData.audioEnUrl, {
      key: 'company-intro-in',
      url: companyIntroData.audioEnInUrl,
    });
  };

  const renderIntroCaptionBox = (mode: 'popup' | 'inline') => {
    const isPopup = mode === 'popup';
    const cls = isPopup
      ? `${
          introCCOpen ? 'pointer-events-auto' : 'pointer-events-none'
        } hidden md:block absolute right-0 top-full mt-2 z-50 w-[min(calc(100vw-2rem),31rem)] rounded-2xl bg-slate-950/95 text-white border border-sky-400/40 shadow-2xl p-3.5 text-left backdrop-blur-sm`
      : 'md:hidden w-full mt-2 rounded-xl bg-slate-950/95 text-white border border-sky-400/40 shadow-lg p-3 text-left';

    return (
      <div className={cls}>
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-sky-300 border-b border-white/10 pb-1.5 mb-2">
          <span className="truncate">Company 3 min. Intro</span>
          {introCCOpen && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIntroCCOpen(false);
              }}
              className="p-0.5 rounded hover:bg-white/15 text-slate-300 shrink-0"
              aria-label="Close captions"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
          {introBucketCues.length === 0 ? (
            <div className="text-xs text-slate-400 py-1">No captions in this interval.</div>
          ) : (
            introBucketCues.map((cue, i) => {
              const isSpokenNow = isIntroActive && audioTime >= cue.start && audioTime <= cue.end;
              return (
                <div
                  key={`${cue.start}-${i}`}
                  className={`rounded-lg px-2.5 py-1.5 text-xs leading-relaxed transition ${
                    isSpokenNow
                      ? 'bg-sky-500/25 border border-sky-400/60 text-white font-semibold'
                      : 'text-slate-200'
                  }`}
                >
                  <span>{cue.text}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Search Bar (~70% compact) + Company 3 min. Intro (~30%) */}
      <div className="flex flex-col md:flex-row items-stretch gap-2.5 md:gap-3">
        {/* Quick Product Lookup (~70% width & compact height) */}
        <div className="w-full md:w-[66%] lg:w-[70%] min-w-0 bg-white rounded-xl border border-slate-200 px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-sm flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                Quick Product Lookup
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Model, Article No. (e.g., DH.HtpD0165), or Keyword
              </p>
            </div>
            <div className="flex items-center gap-1 text-[10px] shrink-0">
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                  <WifiOff className="w-2.5 h-2.5" /> Offline
                </span>
              ) : offlineReady ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Offline Ready
                </span>
              ) : null}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                clearStep2AutoTimer();
                setQuery(e.target.value);
              }}
              placeholder="Search HP-D165, MSH500, OVS-G30, Fre400-E95, Kern ABP..."
              className="w-full pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm focus:bg-white focus:ring-2 focus:ring-sky-500 outline-none"
            />
          </div>
        </div>

        {/* Company 3 min. Intro + CC Button (~30% on desktop, full width on mobile) */}
        <div className="relative w-full md:w-[34%] lg:w-[30%] bg-[#0f2942] text-white rounded-xl px-3 py-2 sm:px-3 sm:py-2.5 shadow-sm flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1.5 text-[10px] font-semibold text-sky-200">
            <span className="truncate">DAIHAN Intro</span>
            {isIntroActive && (
              <span className="font-mono text-white shrink-0">
                {fmtTime(audioTime)} / {fmtTime(activeIntroTotalDur)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleCompanyIntroAudio}
              className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                isIntroActive
                  ? 'bg-emerald-400 text-[#0f2942] border-emerald-300 shadow-xs'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
              }`}
              title="회사 소개 3분 스피치 재생"
            >
              {isIntroActive ? (
                isAudioPlaying ? (
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Play className="w-3.5 h-3.5 shrink-0" />
                )
              ) : (
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">Company 3 min. Intro</span>
            </button>

            <div
              className="relative shrink-0"
              onMouseEnter={() => setIntroHoverCC(true)}
              onMouseLeave={() => setIntroHoverCC(false)}
            >
              <button
                type="button"
                onClick={() => setIntroCCOpen((v) => !v)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-extrabold tracking-tight border transition ${
                  introCCOpen || introHoverCC
                    ? 'bg-amber-400 text-[#0f2942] border-amber-300 shadow-xs'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                }`}
                title="마우스를 올리거나 누르면 자막 표시"
                aria-label="Toggle Company Intro Captions"
              >
                CC
              </button>
            </div>

            {isIntroActive && (
              <button
                type="button"
                onClick={stopGroupAudio}
                className="p-1.5 rounded-lg border border-rose-300/60 bg-rose-500/85 hover:bg-rose-500 text-white transition shrink-0"
                title="음성 정지"
                aria-label="Stop Company Intro"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            )}
          </div>

          {isIntroActive && (
            <div
              ref={introBarRef}
              role="slider"
              tabIndex={0}
              aria-label="Company Intro Seek Bar"
              aria-valuemin={0}
              aria-valuemax={Math.floor(activeIntroTotalDur)}
              aria-valuenow={Math.floor(audioTime)}
              onPointerDown={(e) => {
                draggingIntroRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                handleIntroBarPointer(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingIntroRef.current) handleIntroBarPointer(e.clientX);
              }}
              onPointerUp={() => {
                draggingIntroRef.current = false;
              }}
              onPointerCancel={() => {
                draggingIntroRef.current = false;
              }}
              className="relative w-full h-5 flex items-center cursor-pointer select-none touch-none"
            >
              <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full"
                  style={{ width: `${introProgressPct}%` }}
                />
              </div>
              <div
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-emerald-400 shadow"
                style={{ left: `${introProgressPct}%` }}
              />
            </div>
          )}

          {(introHoverCC || introCCOpen) && renderIntroCaptionBox('popup')}
          {introCCOpen && renderIntroCaptionBox('inline')}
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
                  onTouchStart={(e) => {
                    bannerTouchStartXRef.current = e.touches[0].clientX;
                    bannerSwipedRef.current = false;
                  }}
                  onTouchEnd={(e) => {
                    if (bannerTouchStartXRef.current === null || newReleases.length <= 1) return;
                    const dx = e.changedTouches[0].clientX - bannerTouchStartXRef.current;
                    bannerTouchStartXRef.current = null;
                    if (Math.abs(dx) > 35) {
                      bannerSwipedRef.current = true;
                      setBannerIdx((i) =>
                        dx < 0
                          ? (i + 1) % newReleases.length
                          : (i - 1 + newReleases.length) % newReleases.length
                      );
                    }
                  }}
                  onClick={() => {
                    if (bannerSwipedRef.current) {
                      bannerSwipedRef.current = false;
                      return;
                    }
                    onSelectSeries(activeBanner.id);
                  }}
                  className="cursor-pointer select-none touch-pan-y rounded-xl bg-gradient-to-r from-[#0f2942] via-[#173d61] to-[#1d4e78] text-white p-3.5 sm:p-4 shadow-md hover:shadow-lg transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 max-w-2xl min-w-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-200">
                        <Sparkles className="w-3 h-3" /> New Training Highlight ({bannerIdx + 1}/{newReleases.length})
                      </span>
                      <h3 className="text-base sm:text-lg font-bold leading-snug">{activeBanner.name}</h3>
                      <p className="text-xs sm:text-sm text-slate-200 line-clamp-1">{activeBanner.tagline}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {newReleases.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Previous highlight"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBannerIdx((i) => (i - 1 + newReleases.length) % newReleases.length);
                            }}
                            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next highlight"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBannerIdx((i) => (i + 1) % newReleases.length);
                            }}
                            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <div className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 text-xs font-semibold">
                        <PlayCircle className="w-3.5 h-3.5" /> Study Now
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2.5 gap-2">
                    <div className="flex gap-1.5">
                      {newReleases.map((item, i) => (
                        <button
                          key={item.id}
                          type="button"
                          aria-label={`Highlight ${i + 1}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setBannerIdx(i);
                          }}
                          className={`h-1.5 rounded-full transition-all ${
                            i === bannerIdx ? 'w-7 bg-sky-300' : 'w-2 bg-white/30'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] text-sky-200/80 sm:hidden">Swipe left/right</span>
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
                            unlockMobileAudio();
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

              <div className="bg-[#0f2942] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300">Step 2 • Middle Group</div>
                  <h3 className="text-xl sm:text-2xl font-bold mt-1">{selectedTop.name}</h3>
                  <p className="text-sm text-slate-200 mt-1">{selectedTop.description}</p>
                </div>
                {renderHeaderAudioButtons(
                  `top-${selectedTop.id}`,
                  selectedTop.audioKrUrl,
                  selectedTop.audioEnUrl,
                  selectedTop.audioEnInUrl,
                  selectedTop.krCues,
                  selectedTop.enCues,
                  selectedTop.enInCues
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
                    onClick={() => {
                      unlockMobileAudio();
                      setSelectedMidId(null);
                    }}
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

              <div className="bg-gradient-to-r from-[#0f2942] to-[#1c4b75] text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Step 3 • {selectedTop.name} › {selectedMid.name}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold mt-1">{selectedMid.name}</h3>
                  <p className="text-sm text-slate-200 mt-1">{selectedMid.description}</p>
                </div>
                {selectedMid.audioKrUrl || selectedMid.audioEnUrl || selectedMid.audioEnInUrl
                  ? renderHeaderAudioButtons(
                      `mid-${selectedMid.id}`,
                      selectedMid.audioKrUrl,
                      selectedMid.audioEnUrl,
                      selectedMid.audioEnInUrl,
                      selectedMid.krCues,
                      selectedMid.enCues,
                      selectedMid.enInCues
                    )
                  : (activeAudioKey?.startsWith(`top-${selectedTop.id}-`) ||
                      step2ChainPending ||
                      step2AutoPending) &&
                    renderHeaderAudioButtons(
                      `top-${selectedTop.id}`,
                      selectedTop.audioKrUrl,
                      selectedTop.audioEnUrl,
                      selectedTop.audioEnInUrl,
                      selectedTop.krCues,
                      selectedTop.enCues,
                      selectedTop.enInCues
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
