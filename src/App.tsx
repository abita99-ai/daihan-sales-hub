import React, { useState } from 'react';
import { BookOpen, Home, LogOut, Settings } from 'lucide-react';
import { HubProvider, useHub } from './context/HubContext';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { ProductStudyView } from './components/ProductStudyView';
import { FlashcardsView } from './components/FlashcardsView';
import { AdminView } from './components/AdminView';

const MainShell: React.FC = () => {
  const { currentUser, seriesList, logout } = useHub();
  const [nav, setNav] = useState<'hub' | 'flashcards' | 'admin'>('hub');
  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(null);
  const [selectedTopId, setSelectedTopId] = useState<string | null>(null);
  const [selectedMidId, setSelectedMidId] = useState<string | null>(null);

  const resetToHome = () => {
    setNav('hub');
    setActiveSeriesId(null);
    setSelectedTopId(null);
    setSelectedMidId(null);
  };

  if (!currentUser || currentUser.mustChangePassword) {
    return <LoginScreen />;
  }

  const activeSeries = activeSeriesId ? seriesList.find((s) => s.id === activeSeriesId) || null : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 bg-[#0f2942] text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={resetToHome}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-sky-400 text-[#0f2942] font-extrabold flex items-center justify-center">
              D
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">DAIHAN Scientific Global Sales Hub</div>
              <div className="text-[10px] text-sky-200 hidden sm:block">
                {currentUser.fullName} • {currentUser.tier} ({currentUser.country})
              </div>
            </div>
          </button>

          <nav className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetToHome}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                nav === 'hub' ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Home className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Products</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNav('flashcards');
                setActiveSeriesId(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                nav === 'flashcards' ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Flashcards</span>
            </button>
            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setNav('admin');
                  setActiveSeriesId(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  nav === 'admin' ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Settings className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Admin CMS</span>
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {nav === 'hub' &&
          (activeSeries ? (
            <ProductStudyView
              series={activeSeries}
              onBack={() => setActiveSeriesId(null)}
              onBackToTop={() => {
                setActiveSeriesId(null);
                setSelectedTopId(null);
                setSelectedMidId(null);
              }}
            />
          ) : (
            <DashboardView
              selectedTopId={selectedTopId}
              selectedMidId={selectedMidId}
              onChangeTopId={setSelectedTopId}
              onChangeMidId={setSelectedMidId}
              onSelectSeries={(id) => setActiveSeriesId(id)}
            />
          ))}
        {nav === 'flashcards' && <FlashcardsView />}
        {nav === 'admin' && currentUser.role === 'admin' && <AdminView />}
      </main>
    </div>
  );
};

export default function App() {
  return (
    <HubProvider>
      <MainShell />
    </HubProvider>
  );
}
