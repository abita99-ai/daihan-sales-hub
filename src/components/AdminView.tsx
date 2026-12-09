import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FolderPlus,
  Plus,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { Flashcard, ProductSeries, ResellerTier } from '../types';
import { exportAnalyticsToExcel } from '../utils/download';

export const AdminView: React.FC = () => {
  const {
    users,
    categories,
    seriesList,
    flashcards,
    analytics,
    inviteUser,
    updateUser,
    upsertCategory,
    upsertSeries,
    bulkAddFlashcards,
  } = useHub();

  const [tab, setTab] = useState<'dashboard' | 'users' | 'cms' | 'voca' | 'analytics'>('dashboard');

  // User Invite State
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invTier, setInvTier] = useState<ResellerTier>('Authorized');
  const [invCountry, setInvCountry] = useState('');
  const [invMsg, setInvMsg] = useState('');

  // Analytics Filter
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');

  // CMS Category & Series State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingSeriesId, setEditingSeriesId] = useState<string>('new');
  const [sName, setSName] = useState('');
  const [sCatId, setSCatId] = useState(categories[0]?.id || '');
  const [sTagline, setSTagline] = useState('');
  const [sVideo, setSVideo] = useState('');
  const [sScript, setSScript] = useState('');
  const [sBullets, setSBullets] = useState('');
  const [sFaqQ, setSFaqQ] = useState('');
  const [sFaqA, setSFaqA] = useState('');
  const [sIsNew, setSIsNew] = useState(true);
  const [cmsMsg, setCmsMsg] = useState('');

  // Voca Upload State
  const [vocaMsg, setVocaMsg] = useState('');

  const resellers = users.filter((u) => u.role === 'reseller');
  const newSeriesIds = useMemo(() => new Set(seriesList.filter((s) => s.isNew).map((s) => s.id)), [seriesList]);

  const newMaterialViewRate = useMemo(() => {
    if (resellers.length === 0 || newSeriesIds.size === 0) return 0;
    const viewedByResellers = new Set(
      analytics.filter((e) => newSeriesIds.has(e.seriesId)).map((e) => `${e.userId}:${e.seriesId}`)
    );
    return Math.round((viewedByResellers.size / (resellers.length * newSeriesIds.size)) * 100);
  }, [analytics, resellers.length, newSeriesIds]);

  const countries = useMemo(() => Array.from(new Set(users.map((u) => u.country))), [users]);

  const filteredEvents = useMemo(() => {
    return analytics.filter((e) => {
      if (tierFilter !== 'all' && e.tier !== tierFilter) return false;
      if (countryFilter !== 'all' && e.country !== countryFilter) return false;
      return true;
    });
  }, [analytics, tierFilter, countryFilter]);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const res = inviteUser(invEmail, invName, invTier, invCountry);
    if (!res.ok) setInvMsg(res.error || 'Error');
    else {
      setInvMsg(`Invited ${invEmail}! Temporary password: ${res.tempPassword} (must change on 1st login)`);
      setInvEmail('');
      setInvName('');
      setInvCountry('');
    }
  };

  const loadSeriesIntoForm = (id: string) => {
    setEditingSeriesId(id);
    if (id === 'new') {
      setSName('');
      setSTagline('');
      setSVideo('');
      setSScript('');
      setSBullets('');
      setSFaqQ('');
      setSFaqA('');
      setSIsNew(true);
      return;
    }
    const s = seriesList.find((x) => x.id === id);
    if (!s) return;
    setSName(s.name);
    setSCatId(s.categoryId);
    setSTagline(s.tagline);
    setSVideo(s.videoUrl);
    setSScript(s.videoScript);
    setSBullets(s.overviewBullets.join('\n'));
    setSFaqQ(s.faqs[0]?.question || '');
    setSFaqA(s.faqs[0]?.answer || '');
    setSIsNew(s.isNew);
  };

  const handleSaveSeries = (e: React.FormEvent) => {
    e.preventDefault();
    const existing = seriesList.find((x) => x.id === editingSeriesId);
    const id = existing ? existing.id : `series-${Date.now()}`;
    const faqs = existing ? [...existing.faqs] : [];
    if (sFaqQ.trim() && sFaqA.trim()) {
      if (faqs.length > 0) faqs[0] = { ...faqs[0], question: sFaqQ.trim(), answer: sFaqA.trim() };
      else faqs.push({ id: `faq-${Date.now()}`, question: sFaqQ.trim(), answer: sFaqA.trim() });
    }
    const updated: ProductSeries = {
      id,
      categoryId: sCatId,
      name: sName.trim(),
      tagline: sTagline.trim(),
      videoUrl: sVideo.trim(),
      videoScript: sScript.trim(),
      overviewBullets: sBullets
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      models: existing?.models || [],
      images: existing?.images || [],
      faqs,
      isNew: sIsNew,
    };
    upsertSeries(updated);
    setCmsMsg(`Saved "${updated.name}"! Auto-TTS is immediately active for all FAQs.`);
  };

  const handleVocaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws);
    const newCards: Flashcard[] = rows
      .filter((r) => r.term || r.Term)
      .map((r, i) => ({
        id: `fc-imp-${Date.now()}-${i}`,
        categoryId: r.categoryId || r.Category || categories[0]?.id || 'hotplates-stirrers',
        term: String(r.term || r.Term || '').trim(),
        meaning: String(r.meaning || r.Meaning || '').trim(),
        example: String(r.example || r.Example || '').trim(),
      }));
    if (newCards.length > 0) {
      bulkAddFlashcards(newCards);
      setVocaMsg(`Imported ${newCards.length} flashcards from ${file.name}!`);
    } else {
      setVocaMsg('No valid rows found. Use columns: term, meaning, example, categoryId.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">PO Admin & Content Management System</h2>
          <p className="text-xs text-slate-500">Manage resellers, product series, YouTube/Vimeo links, flashcards & analytics</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['dashboard', 'Dashboard'],
              ['users', 'User Mgmt'],
              ['cms', 'Product CMS'],
              ['voca', 'Vocabulary Center'],
              ['analytics', 'Analytics'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${
                tab === key ? 'bg-[#0f2942] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Dashboard Stats */}
      {tab === 'dashboard' && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500 font-semibold">Active Resellers</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {resellers.filter((r) => r.status === 'active').length} / {resellers.length}
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500 font-semibold">New Material View Rate</div>
            <div className="text-2xl font-extrabold text-sky-700 mt-1">{newMaterialViewRate}%</div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500 font-semibold">Product Series / Categories</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {seriesList.length} / {categories.length}
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <div className="text-xs text-slate-500 font-semibold">Total Flashcards</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{flashcards.length}</div>
          </div>
        </div>
      )}

      {/* 2. User Mgmt */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleInvite} className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-sky-700" /> Invite Reseller
            </h3>
            <input
              type="email"
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="reseller@partner.com"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
              required
            />
            <input
              type="text"
              value={invName}
              onChange={(e) => setInvName(e.target.value)}
              placeholder="Partner Name / Company"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={invTier}
                onChange={(e) => setInvTier(e.target.value as ResellerTier)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              >
                <option value="Gold">Gold Tier</option>
                <option value="Silver">Silver Tier</option>
                <option value="Authorized">Authorized</option>
              </select>
              <input
                type="text"
                value={invCountry}
                onChange={(e) => setInvCountry(e.target.value)}
                placeholder="Country (e.g. Brazil)"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                required
              />
            </div>
            <button type="submit" className="w-full py-2 bg-[#0f2942] text-white rounded-xl text-xs font-semibold">
              Create Invite Account
            </button>
            {invMsg && <p className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg">{invMsg}</p>}
          </form>

          <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 overflow-x-auto">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-3">
              <Users className="w-4 h-4 text-sky-700" /> Partner Accounts ({users.length})
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Partner</th>
                  <th className="py-2">Tier</th>
                  <th className="py-2">Country</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100">
                    <td className="py-2.5">
                      <div className="font-bold text-slate-900">{u.fullName}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={u.tier}
                        onChange={(e) => updateUser(u.id, { tier: e.target.value as ResellerTier })}
                        className="border border-slate-200 rounded px-2 py-1 text-xs"
                      >
                        <option value="Gold">Gold</option>
                        <option value="Silver">Silver</option>
                        <option value="Authorized">Authorized</option>
                      </select>
                    </td>
                    <td className="py-2.5">{u.country}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          u.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-2.5">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })
                          }
                          className="text-xs font-semibold text-sky-700 hover:underline flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Product CMS */}
      {tab === 'cms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FolderPlus className="w-4 h-4 text-sky-700" /> Add Category
            </h3>
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short Description"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!catName.trim()) return;
                upsertCategory({
                  id: catName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  name: catName.trim(),
                  description: catDesc.trim(),
                  sortOrder: categories.length + 1,
                });
                setCatName('');
                setCatDesc('');
              }}
              className="w-full py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold"
            >
              Save Category
            </button>
          </div>

          <form onSubmit={handleSaveSeries} className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-sky-700" /> Edit / Create Product Series
              </h3>
              <select
                value={editingSeriesId}
                onChange={(e) => loadSeriesIntoForm(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs max-w-xs"
              >
                <option value="new">+ Create New Series</option>
                {seriesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="Series Name (e.g., Smart Oven SOF Series)"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
                required
              />
              <select
                value={sCatId}
                onChange={(e) => setSCatId(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={sTagline}
              onChange={(e) => setSTagline(e.target.value)}
              placeholder="Tagline"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />
            <input
              type="url"
              value={sVideo}
              onChange={(e) => setSVideo(e.target.value)}
              placeholder="YouTube or Vimeo URL (Unlisted supported)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />
            <textarea
              rows={2}
              value={sScript}
              onChange={(e) => setSScript(e.target.value)}
              placeholder="Video Script / Subtitles (English)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />
            <textarea
              rows={3}
              value={sBullets}
              onChange={(e) => setSBullets(e.target.value)}
              placeholder="Overview Bullet Points (one per line, no prices)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={sFaqQ}
                onChange={(e) => setSFaqQ(e.target.value)}
                placeholder="Primary FAQ Question"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
              <input
                type="text"
                value={sFaqA}
                onChange={(e) => setSFaqA(e.target.value)}
                placeholder="FAQ Answer (Auto-TTS enabled)"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={sIsNew} onChange={(e) => setSIsNew(e.target.checked)} />
              Show in Dashboard New Training Rolling Banner
            </label>
            <button type="submit" className="px-5 py-2 bg-[#0f2942] text-white rounded-xl text-xs font-semibold">
              Save Product Series
            </button>
            {cmsMsg && <p className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg">{cmsMsg}</p>}
          </form>
        </div>
      )}

      {/* 4. Vocabulary Center */}
      {tab === 'voca' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Bulk Flashcard Import (Excel / CSV)
          </h3>
          <p className="text-xs text-slate-600">
            Upload an <code>.xlsx</code> or <code>.csv</code> file with columns: <code>term</code>,{' '}
            <code>meaning</code>, <code>example</code>, <code>categoryId</code>.
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleVocaUpload}
            className="block text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-800 hover:file:bg-sky-100"
          />
          {vocaMsg && <p className="text-xs text-emerald-700 font-semibold">{vocaMsg}</p>}
        </div>
      )}

      {/* 5. Analytics */}
      {tab === 'analytics' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-sky-700" /> Learning & Engagement Analytics ({filteredEvents.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
              >
                <option value="all">All Tiers</option>
                <option value="Gold">Gold</option>
                <option value="Silver">Silver</option>
                <option value="Authorized">Authorized</option>
              </select>
              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
              >
                <option value="all">All Countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => exportAnalyticsToExcel(filteredEvents)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Export Excel (.xlsx)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Time</th>
                  <th className="py-2">Reseller</th>
                  <th className="py-2">Tier / Country</th>
                  <th className="py-2">Product Series</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.slice(0, 50).map((e) => (
                  <tr key={e.id} className="border-b border-slate-100">
                    <td className="py-2 text-slate-500">{new Date(e.createdAt).toLocaleString()}</td>
                    <td className="py-2 font-semibold text-slate-800">{e.userName}</td>
                    <td className="py-2">
                      {e.tier} • {e.country}
                    </td>
                    <td className="py-2 text-slate-700">{e.seriesName}</td>
                    <td className="py-2 font-mono text-sky-700">{e.eventType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
