import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, RotateCcw, Volume2 } from 'lucide-react';
import { useHub } from '../context/HubContext';
import { speakEnglish } from '../utils/tts';

export const FlashcardsView: React.FC = () => {
  const { categories, flashcards, flashcardProgress, setCardStatus } = useHub();
  const [catFilter, setCatFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'review'>('all');
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const deck = useMemo(() => {
    return flashcards.filter((c) => {
      if (catFilter !== 'all' && c.categoryId !== catFilter) return false;
      if (modeFilter === 'review' && flashcardProgress[c.id] === 'known') return false;
      return true;
    });
  }, [flashcards, catFilter, modeFilter, flashcardProgress]);

  const knownCount = flashcards.filter((c) => flashcardProgress[c.id] === 'known').length;
  const current = deck[idx % Math.max(1, deck.length)];

  const handleClassify = (status: 'review' | 'known') => {
    if (!current) return;
    setCardStatus(current.id, status);
    setFlipped(false);
    setIdx((i) => (i + 1) % Math.max(1, deck.length));
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-sky-700" /> Technical Vocabulary Flashcards
            </h2>
            <p className="text-xs text-slate-500">
              Mastered: {knownCount} / {flashcards.length} terms • Tap card to flip, swipe or tap buttons
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setModeFilter('all');
                setIdx(0);
                setFlipped(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                modeFilter === 'all' ? 'bg-[#0f2942] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setModeFilter('review');
                setIdx(0);
                setFlipped(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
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
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-slate-50"
        >
          <option value="all">All Categories ({flashcards.length} cards)</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({flashcards.filter((f) => f.categoryId === c.id).length})
            </option>
          ))}
        </select>
      </div>

      {!current ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <div className="text-sm font-bold text-slate-900">All cards in this deck are mastered!</div>
          <button
            type="button"
            onClick={() => setModeFilter('all')}
            className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold"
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
              className={`relative w-full h-72 transition-transform duration-500 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden bg-gradient-to-br from-[#0f2942] to-[#1a436b] text-white rounded-3xl p-6 shadow-xl flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/15">
                    {categories.find((c) => c.id === current.categoryId)?.name || 'General'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(current.term);
                    }}
                    className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
                    title="Pronounce Term"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-center px-2">
                  <div className="text-2xl font-bold leading-snug">{current.term}</div>
                  <div className="text-xs text-sky-200 mt-3">Tap card to reveal definition & sales example</div>
                </div>
                <div className="text-center text-[11px] text-slate-300">
                  Card {(idx % deck.length) + 1} of {deck.length}
                </div>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white border-2 border-sky-600 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-700">{current.term}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(`${current.meaning}. Example: ${current.example}`);
                    }}
                    className="p-2 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100"
                    title="Listen to Meaning & Example"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Definition</div>
                    <p className="text-sm text-slate-800 font-medium">{current.meaning}</p>
                  </div>
                  <div className="bg-sky-50 rounded-xl p-3 border border-sky-100">
                    <div className="text-[11px] font-bold uppercase text-sky-700">Field Sales Example</div>
                    <p className="text-xs text-slate-700 mt-0.5 italic">&ldquo;{current.example}&rdquo;</p>
                  </div>
                </div>
                <div className="text-center text-[11px] text-slate-400">
                  Swipe left: Need Review • Swipe right: Got it
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleClassify('review')}
              className="py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <RotateCcw className="w-4 h-4" /> Need Review
            </button>
            <button
              type="button"
              onClick={() => handleClassify('known')}
              className="py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Got it!
            </button>
          </div>
        </>
      )}
    </div>
  );
};
