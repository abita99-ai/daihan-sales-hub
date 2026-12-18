import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { speakDualAccentTwice, stopSpeaking } from '../utils/tts';

function createShuffledOrder(length: number, avoidFirst?: number): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (length > 1 && avoidFirst !== undefined && arr[0] === avoidFirst) {
    const swapIdx = 1 + Math.floor(Math.random() * (length - 1));
    [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
  }
  return arr;
}

type PlaybackMode = 'idle' | 'category' | 'random';

export const FlashcardsView: React.FC = () => {
  const { categories, flashcards, flashcardProgress, setCardStatus } = useHub();
  const [catFilter, setCatFilter] = useState<string>('all');
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('idle');
  const [playSeq, setPlaySeq] = useState(0);
  const [shuffledOrder, setShuffledOrder] = useState<number[]>([]);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const playbackModeRef = useRef<PlaybackMode>('idle');
  playbackModeRef.current = playbackMode;
  const randomMode = playbackMode === 'random';

  const deck = useMemo(() => {
    return flashcards.filter((c) => {
      if (catFilter !== 'all' && c.categoryId !== catFilter) return false;
      return true;
    });
  }, [flashcards, catFilter]);

  const deckLengthRef = useRef(deck.length);
  deckLengthRef.current = deck.length;
  const randomModeRef = useRef(randomMode);
  randomModeRef.current = randomMode;
  const shuffledOrderRef = useRef(shuffledOrder);
  shuffledOrderRef.current = shuffledOrder;
  const idxRef = useRef(idx);
  idxRef.current = idx;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of flashcards) {
      counts[f.categoryId] = (counts[f.categoryId] || 0) + 1;
    }
    return counts;
  }, [flashcards]);

  const knownCount = useMemo(
    () => flashcards.filter((c) => flashcardProgress[c.id] === 'known').length,
    [flashcards, flashcardProgress]
  );

  const activeDeckIndex =
    randomMode && shuffledOrder.length === deck.length && deck.length > 0
      ? shuffledOrder[idx % deck.length]
      : idx % Math.max(1, deck.length);
  const current = deck[activeDeckIndex];

  const clearAutoTimer = () => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  };

  const stopAudio = () => {
    clearAutoTimer();
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    stopSpeaking();
    setIsPlaying(false);
  };

  const advanceToNextCard = () => {
    const len = deckLengthRef.current;
    if (len === 0) return;
    setFlipped(false);
    if (randomModeRef.current && len > 1) {
      const order = shuffledOrderRef.current;
      const curPos = idxRef.current;
      if (order.length !== len || curPos + 1 >= len) {
        const lastIdx = order.length === len ? order[order.length - 1] : undefined;
        setShuffledOrder(createShuffledOrder(len, lastIdx));
        setIdx(0);
      } else {
        setIdx(curPos + 1);
      }
    } else {
      setIdx((i) => (i + 1) % len);
    }
  };

  const scheduleAutoNext = (side: 'front' | 'back') => {
    if (playbackModeRef.current === 'idle' || deckLengthRef.current === 0) return;
    clearAutoTimer();
    autoTimerRef.current = window.setTimeout(() => {
      autoTimerRef.current = null;
      if (playbackModeRef.current === 'idle' || deckLengthRef.current === 0) return;
      if (side === 'front') {
        setFlipped(true);
      } else {
        advanceToNextCard();
      }
    }, 2000);
  };

  const playSideAudio = (side: 'front' | 'back') => {
    if (!current) return;
    stopAudio();
    const url = side === 'front' ? current.frontAudioUrl : current.backAudioUrl;
    if (url) {
      const audio = new Audio(url);
      audioRef.current = audio;
      setIsPlaying(true);
      audio.onended = () => {
        setIsPlaying(false);
        scheduleAutoNext(side);
      };
      audio.onerror = () => setIsPlaying(false);
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      const text = side === 'front' ? current.term : `${current.meaning}. Example: ${current.example}`;
      setIsPlaying(true);
      speakDualAccentTwice(text, () => {
        setIsPlaying(false);
        scheduleAutoNext(side);
      });
    }
  };

  // Auto-start audio when card/side changes once playback has started
  useEffect(() => {
    if (!current || playbackMode === 'idle') return;
    playSideAudio(flipped ? 'back' : 'front');
    return () => stopAudio();
  }, [current?.id, flipped, playbackMode, playSeq]);

  const handlePrev = () => {
    if (deck.length === 0) return;
    clearAutoTimer();
    setFlipped(false);
    setIdx((i) => (i - 1 + deck.length) % deck.length);
  };

  const handleNext = () => {
    if (deck.length === 0) return;
    clearAutoTimer();
    advanceToNextCard();
  };

  const handleMarkKnown = () => {
    if (!current) return;
    clearAutoTimer();
    setCardStatus(current.id, 'known');
    advanceToNextCard();
  };

  const startCategoryOrder = () => {
    clearAutoTimer();
    setFlipped(false);
    if (playbackMode === 'random') {
      setIdx(0);
    }
    setPlaybackMode('category');
    setPlaySeq((s) => s + 1);
  };

  const startRandomOrder = () => {
    clearAutoTimer();
    setFlipped(false);
    const avoidIdx =
      playbackMode === 'random' && shuffledOrder.length === deck.length
        ? shuffledOrder[idx % Math.max(1, deck.length)]
        : idx % Math.max(1, deck.length);
    setShuffledOrder(createShuffledOrder(deck.length, avoidIdx));
    setIdx(0);
    setPlaybackMode('random');
    setPlaySeq((s) => s + 1);
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-sky-700" /> Technical Vocabulary Flashcards ({flashcards.length})
            </h2>
            <p className="text-sm text-slate-600">
              Mastered: {knownCount} / {flashcards.length}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startCategoryOrder}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold transition ${
                playbackMode === 'category'
                  ? 'bg-[#0f2942] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="카테고리별 순서대로 자동 진행"
            >
              <ListOrdered className="w-4 h-4" />
              카테고리별 순서
            </button>
            <button
              type="button"
              onClick={startRandomOrder}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold transition ${
                playbackMode === 'random'
                  ? 'bg-[#0f2942] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="카드 순서 랜덤으로 자동 진행"
            >
              <Shuffle className="w-4 h-4" />
              랜덤 순서
            </button>
          </div>
        </div>

        <select
          value={catFilter}
          onChange={(e) => {
            clearAutoTimer();
            const nextCat = e.target.value;
            const nextLen =
              nextCat === 'all' ? flashcards.length : categoryCounts[nextCat] || 0;
            setCatFilter(nextCat);
            if (playbackMode === 'random') {
              setShuffledOrder(createShuffledOrder(nextLen));
            }
            setIdx(0);
            setFlipped(false);
            if (playbackMode !== 'idle') {
              setPlaySeq((s) => s + 1);
            }
          }}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-50"
        >
          <option value="all">All Categories ({flashcards.length} cards)</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({categoryCounts[c.id] || 0})
            </option>
          ))}
          {(categoryCounts['miscellaneous'] || 0) > 0 && (
            <option value="miscellaneous">
              Miscellaneous ({categoryCounts['miscellaneous']})
            </option>
          )}
        </select>
      </div>

      {!current ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <div className="text-lg font-bold text-slate-900">No flashcards in this category yet.</div>
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className="px-5 py-2.5 rounded-xl bg-sky-700 text-white text-sm font-semibold"
          >
            Show All Cards
          </button>
        </div>
      ) : (
        <>
          <div
            className="perspective-1000 cursor-pointer select-none"
            onClick={() => {
              clearAutoTimer();
              if (playbackMode === 'idle') {
                setPlaybackMode('category');
              }
              setFlipped((f) => !f);
            }}
            onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX === null) return;
              const dx = e.changedTouches[0].clientX - touchStartX;
              if (dx > 60) handlePrev();
              else if (dx < -60) handleNext();
              setTouchStartX(null);
            }}
          >
            <div
              className={`relative w-full h-88 sm:h-96 transition-transform duration-500 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden bg-gradient-to-br from-[#0f2942] to-[#1a436b] text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold px-3 py-1 rounded-full bg-white/15">
                    {categories.find((c) => c.id === current.categoryId)?.name ||
                      (current.categoryId === 'miscellaneous' ? 'Miscellaneous' : 'General')}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isPlaying) stopAudio();
                      else playSideAudio('front');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-semibold"
                  >
                    {isPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    {isPlaying ? 'Stop' : '3× Audio'}
                  </button>
                </div>

                <div className="text-center px-3 space-y-2">
                  <div className="text-2xl sm:text-3xl font-extrabold leading-snug">{current.term}</div>
                  {current.termKo && (
                    <div className="text-base sm:text-lg font-semibold text-sky-200">{current.termKo}</div>
                  )}
                  <div className="text-xs sm:text-sm text-slate-300 pt-2">
                    {playbackMode === 'idle'
                      ? 'Tap card to start (or choose a mode above)'
                      : 'Tap card to flip • Auto-next 2s'}
                  </div>
                </div>

                <div className="text-center text-xs sm:text-sm text-slate-300 font-medium">
                  Card {(idx % deck.length) + 1} of {deck.length}
                </div>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white border-2 border-sky-600 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col justify-between overflow-y-auto">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm sm:text-base font-bold text-sky-800">{current.term}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isPlaying) stopAudio();
                      else playSideAudio('back');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs sm:text-sm font-semibold"
                  >
                    {isPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    {isPlaying ? 'Stop' : '3× Audio'}
                  </button>
                </div>

                <div className="space-y-3 my-2">
                  <div>
                    <div className="text-xs font-bold uppercase text-slate-400">Definition</div>
                    <p className="text-base sm:text-lg text-slate-900 font-semibold leading-snug">{current.meaning}</p>
                    {current.meaningKo && (
                      <p className="text-sm sm:text-base text-slate-600 mt-1">{current.meaningKo}</p>
                    )}
                  </div>
                  <div className="bg-sky-50 rounded-xl p-3.5 border border-sky-100 space-y-1">
                    <div className="text-xs font-bold uppercase text-sky-700">Field Sales Example</div>
                    <p className="text-sm sm:text-base text-slate-800 italic">&ldquo;{current.example}&rdquo;</p>
                    {current.exampleKo && (
                      <p className="text-xs sm:text-sm text-slate-600">{current.exampleKo}</p>
                    )}
                  </div>
                </div>

                <div className="text-center text-xs text-slate-400">
                  Swipe left: Next • Swipe right: Prev
                </div>
              </div>
            </div>
          </div>

          {/* Prev / Next Navigation + Got it Control */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              className="py-3 rounded-2xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 transition"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              onClick={handleMarkKnown}
              className="py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Got it!
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="py-3 rounded-2xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 transition"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
