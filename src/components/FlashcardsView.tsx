import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { speakDualAccentTwice, stopSpeaking } from '../utils/tts';

export const FlashcardsView: React.FC = () => {
  const { categories, flashcards, flashcardProgress, setCardStatus } = useHub();
  const [catFilter, setCatFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'review'>('all');
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const deck = useMemo(() => {
    return flashcards.filter((c) => {
      if (catFilter !== 'all' && c.categoryId !== catFilter) return false;
      if (modeFilter === 'review' && flashcardProgress[c.id] === 'known') return false;
      return true;
    });
  }, [flashcards, catFilter, modeFilter, flashcardProgress]);

  const knownCount = flashcards.filter((c) => flashcardProgress[c.id] === 'known').length;
  const current = deck[idx % Math.max(1, deck.length)];

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    stopSpeaking();
    setIsPlaying(false);
  };

  const playSideAudio = (side: 'front' | 'back') => {
    if (!current) return;
    stopAudio();
    const url = side === 'front' ? current.frontAudioUrl : current.backAudioUrl;
    if (url) {
      const audio = new Audio(url);
      audioRef.current = audio;
      setIsPlaying(true);
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => setIsPlaying(false);
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      const text = side === 'front' ? current.term : `${current.meaning}. Example: ${current.example}`;
      setIsPlaying(true);
      speakDualAccentTwice(text, () => setIsPlaying(false));
    }
  };

  // Auto-start audio whenever card or side changes (3x: 2x US Female + 1x Indian Male)
  useEffect(() => {
    if (!current) return;
    playSideAudio(flipped ? 'back' : 'front');
    return () => stopAudio();
  }, [current?.id, flipped]);

  const handlePrev = () => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIdx((i) => (i - 1 + deck.length) % deck.length);
  };

  const handleNext = () => {
    if (deck.length === 0) return;
    setFlipped(false);
    setIdx((i) => (i + 1) % deck.length);
  };

  const handleClassify = (status: 'review' | 'known') => {
    if (!current) return;
    setCardStatus(current.id, status);
    setFlipped(false);
    setIdx((i) => (i + 1) % Math.max(1, deck.length));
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
              Mastered: {knownCount} / {flashcards.length} • Auto-plays 3× (2× US Female + 1× Indian Male)
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setModeFilter('all');
                setIdx(0);
                setFlipped(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold ${
                modeFilter === 'all' ? 'bg-[#0f2942] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              All ({flashcards.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setModeFilter('review');
                setIdx(0);
                setFlipped(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-sm font-bold ${
                modeFilter === 'review' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Need Review
            </button>
          </div>
        </div>

        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setIdx(0);
            setFlipped(false);
          }}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-50"
        >
          <option value="all">All Categories ({flashcards.length} cards)</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({flashcards.filter((f) => f.categoryId === c.id).length})
            </option>
          ))}
          {flashcards.some((f) => f.categoryId === 'miscellaneous') && (
            <option value="miscellaneous">
              Miscellaneous ({flashcards.filter((f) => f.categoryId === 'miscellaneous').length})
            </option>
          )}
        </select>
      </div>

      {!current ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <div className="text-lg font-bold text-slate-900">All cards in this deck are mastered!</div>
          <button
            type="button"
            onClick={() => setModeFilter('all')}
            className="px-5 py-2.5 rounded-xl bg-sky-700 text-white text-sm font-semibold"
          >
            Show All Cards
          </button>
        </div>
      ) : (
        <>
          <div
            className="perspective-1000 cursor-pointer select-none"
            onClick={() => setFlipped((f) => !f)}
            onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX === null) return;
              const dx = e.changedTouches[0].clientX - touchStartX;
              if (dx > 60) handleClassify('known');
              else if (dx < -60) handleClassify('review');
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
                    Tap card to flip • Auto-plays 2× US Female + 1× Indian Male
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
                  Swipe left: Need Review • Swipe right: Got it
                </div>
              </div>
            </div>
          </div>

          {/* Prev / Next Navigation + Classification Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              className="py-3 rounded-2xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 transition"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              onClick={() => handleClassify('review')}
              className="py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 transition"
            >
              <RotateCcw className="w-4 h-4" /> Need Review
            </button>
            <button
              type="button"
              onClick={() => handleClassify('known')}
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
