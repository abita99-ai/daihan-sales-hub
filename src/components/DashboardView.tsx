import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Clock,
  FolderTree,
  PlayCircle,
  Search,
  Sparkles,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { ProductSeries } from '../types';

interface Props {
  onSelectSeries: (seriesId: string) => void;
}

export const DashboardView: React.FC<Props> = ({ onSelectSeries }) => {
  const { categories, seriesList, recentSeriesIds, isOnline, offlineReady } = useHub();
  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [bannerIdx, setBannerIdx] = useState(0);

  const newReleases = useMemo(() => seriesList.filter((s) => s.isNew), [seriesList]);

  useEffect(() => {
    if (newReleases.length <= 1) return;
    const t = setInterval(() => setBannerIdx((i) => (i + 1) % newReleases.length), 5000);
    return () => clearInterval(t);
  }, [newReleases.length]);

  const filteredSeries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return seriesList.filter((s) => {
      if (selectedCategoryId !== 'all' && s.categoryId !== selectedCategoryId) return false;
      if (!q) return true;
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
  }, [seriesList, selectedCategoryId, query]);

  const recentSeries = useMemo(
    () =>
      recentSeriesIds
        .map((id) => seriesList.find((s) => s.id === id))
        .filter((s): s is ProductSeries => Boolean(s)),
    [recentSeriesIds, seriesList]
  );

  const activeBanner = newReleases[bannerIdx % Math.max(1, newReleases.length)];

  return (
    <div className="space-y-6">
      {/* Status & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Quick Product Lookup</h2>
            <p className="text-xs text-slate-500">
              Search by Model Name, Article No. (e.g., DH.WHP01500), or Keyword
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {!isOnline ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
                <WifiOff className="w-3.5 h-3.5" /> Offline Mode (Cached)
              </span>
            ) : offlineReady ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Offline Ready
              </span>
            ) : null}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search HP-D165, MSH500, OVS-G30, Fre400-E95, EVA02, DH.HtpD0165..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-sky-500 outline-none"
          />
        </div>
      </div>

      {/* Rolling New Training Banner */}
      {activeBanner && !query && (
        <div
          onClick={() => onSelectSeries(activeBanner.id)}
          className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#0f2942] via-[#173d61] to-[#1d4e78] text-white p-5 shadow-md hover:shadow-lg transition relative overflow-hidden"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-400/20 text-sky-200">
                <Sparkles className="w-3 h-3" /> New Training Release ({bannerIdx + 1}/{newReleases.length})
              </span>
              <h3 className="text-lg sm:text-xl font-bold leading-snug">{activeBanner.name}</h3>
              <p className="text-xs sm:text-sm text-slate-200">{activeBanner.tagline}</p>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-xs font-semibold shrink-0">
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
                  i === bannerIdx ? 'w-7 bg-sky-300' : 'w-2 bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Recently Viewed Equipment */}
      {recentSeries.length > 0 && !query && (
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mb-2.5">
            <Clock className="w-4 h-4 text-sky-700" /> Recently Viewed Equipment
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recentSeries.slice(0, 3).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSeries(s.id)}
                className="text-left bg-white border border-slate-200 hover:border-sky-400 rounded-xl p-3.5 transition shadow-xs"
              >
                <div className="text-xs font-bold text-slate-900 line-clamp-1">{s.name}</div>
                <div className="text-[11px] text-slate-500 line-clamp-1 mt-1">{s.tagline}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Tree & Product Series Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Tree Sidebar / Horizontal Pills on Mobile */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 h-fit">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mb-3">
            <FolderTree className="w-4 h-4 text-sky-700" /> Equipment Categories ({categories.length})
          </h3>
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`shrink-0 text-left px-3 py-2 rounded-xl text-xs font-semibold transition ${
                selectedCategoryId === 'all'
                  ? 'bg-[#0f2942] text-white'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              All Product Series ({seriesList.length})
            </button>
            {categories
              .slice()
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((cat) => {
                const count = seriesList.filter((s) => s.categoryId === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`shrink-0 text-left px-3 py-2 rounded-xl text-xs font-medium transition flex items-center justify-between gap-2 ${
                      selectedCategoryId === cat.id
                        ? 'bg-[#0f2942] text-white font-semibold'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span className="text-[11px] opacity-75">{count}</span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Series Results */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">
              Product Series ({filteredSeries.length})
            </h3>
          </div>
          {filteredSeries.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              No matching equipment found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSeries.map((s) => {
                const catName = categories.find((c) => c.id === s.categoryId)?.name || '';
                return (
                  <div
                    key={s.id}
                    onClick={() => onSelectSeries(s.id)}
                    className="cursor-pointer bg-white border border-slate-200 hover:border-sky-500 rounded-2xl p-4 shadow-xs hover:shadow-md transition flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {catName}
                        </span>
                        {s.isNew && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 text-sky-700">
                            NEW
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900">{s.name}</h4>
                      <p className="text-xs text-slate-500 line-clamp-1">{s.tagline}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {s.models.slice(0, 3).map((m, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-mono"
                          >
                            {m.model}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
