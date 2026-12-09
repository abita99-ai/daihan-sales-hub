import React, { createContext, useContext, useEffect, useState } from 'react';
import seedRaw from '../data/seedData.json';
import {
  AnalyticsEvent,
  Category,
  Flashcard,
  FlashcardStatus,
  ProductSeries,
  ResellerTier,
  UserProfile,
} from '../types';
import { idbGet, idbSet } from '../utils/offlineStore';

const INITIAL_USERS: UserProfile[] = [
  {
    id: 'u-admin-1',
    email: 'admin@daihan-sci.com',
    fullName: 'Global Sales PO (HQ)',
    password: 'password123',
    role: 'admin',
    tier: 'Gold',
    country: 'South Korea',
    status: 'active',
    mustChangePassword: false,
    createdAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'u-reseller-1',
    email: 'partner.eu@labdist.de',
    fullName: 'Marcus Weber (EU LabDist)',
    password: 'changeme123',
    role: 'reseller',
    tier: 'Gold',
    country: 'Germany',
    status: 'active',
    mustChangePassword: true,
    createdAt: '2026-12-05T10:30:00Z',
  },
  {
    id: 'u-reseller-2',
    email: 'sales@biotech-usa.com',
    fullName: 'Elena Rostova (US BioTech)',
    password: 'changeme123',
    role: 'reseller',
    tier: 'Silver',
    country: 'United States',
    status: 'active',
    mustChangePassword: false,
    createdAt: '2026-12-06T14:15:00Z',
  },
];

const INITIAL_EVENTS: AnalyticsEvent[] = [
  {
    id: 'ev-1',
    userId: 'u-reseller-1',
    userEmail: 'partner.eu@labdist.de',
    userName: 'Marcus Weber (EU LabDist)',
    tier: 'Gold',
    country: 'Germany',
    seriesId: 'hp-d-550',
    seriesName: 'Highlight High-Temp Hot Plates (HP-D165 / HP-D200)',
    eventType: 'play_video',
    createdAt: '2026-12-08T08:12:00Z',
  },
  {
    id: 'ev-2',
    userId: 'u-reseller-2',
    userEmail: 'sales@biotech-usa.com',
    userName: 'Elena Rostova (US BioTech)',
    tier: 'Silver',
    country: 'United States',
    seriesId: 'ult-freezers-fridges',
    seriesName: 'ULT Freezers & Smart Refrigerators (DuoFreez / UniFreez / Ref)',
    eventType: 'view_series',
    createdAt: '2026-12-08T16:40:00Z',
  },
];

interface HubContextValue {
  currentUser: UserProfile | null;
  isOnline: boolean;
  offlineReady: boolean;
  users: UserProfile[];
  categories: Category[];
  seriesList: ProductSeries[];
  flashcards: Flashcard[];
  flashcardProgress: Record<string, FlashcardStatus>;
  recentSeriesIds: string[];
  analytics: AnalyticsEvent[];
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
  completePasswordChange: (newPassword: string) => void;
  recordEvent: (seriesId: string, eventType: AnalyticsEvent['eventType']) => void;
  setCardStatus: (cardId: string, status: FlashcardStatus) => void;
  upsertCategory: (cat: Category) => void;
  upsertSeries: (series: ProductSeries) => void;
  bulkAddFlashcards: (cards: Flashcard[]) => void;
  inviteUser: (email: string, fullName: string, tier: ResellerTier, country: string) => { ok: boolean; tempPassword?: string; error?: string };
  updateUser: (userId: string, patch: Partial<UserProfile>) => void;
  resetDemoData: () => void;
}

const HubContext = createContext<HubContextValue | null>(null);

const LS_KEY = 'dsh_state_v1';

export const HubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [offlineReady, setOfflineReady] = useState(false);

  const [users, setUsers] = useState<UserProfile[]>(() => {
    try {
      const saved = localStorage.getItem(LS_KEY + '_users');
      return saved ? JSON.parse(saved) : INITIAL_USERS;
    } catch {
      return INITIAL_USERS;
    }
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LS_KEY + '_session');
    } catch {
      return null;
    }
  });

  const [categories, setCategories] = useState<Category[]>(seedRaw.categories as Category[]);
  const [seriesList, setSeriesList] = useState<ProductSeries[]>(seedRaw.series as ProductSeries[]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>(seedRaw.flashcards as Flashcard[]);

  const [flashcardProgress, setFlashcardProgress] = useState<Record<string, FlashcardStatus>>(() => {
    try {
      const saved = localStorage.getItem(LS_KEY + '_fcprog');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [recentSeriesIds, setRecentSeriesIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LS_KEY + '_recent');
      return saved ? JSON.parse(saved) : ['hp-d-550', 'ovs-series', 'ult-freezers-fridges'];
    } catch {
      return ['hp-d-550', 'ovs-series', 'ult-freezers-fridges'];
    }
  });

  const [analytics, setAnalytics] = useState<AnalyticsEvent[]>(() => {
    try {
      const saved = localStorage.getItem(LS_KEY + '_analytics');
      return saved ? JSON.parse(saved) : INITIAL_EVENTS;
    } catch {
      return INITIAL_EVENTS;
    }
  });

  // Load any CMS edits cached in IndexedDB for offline field use
  useEffect(() => {
    let mounted = true;
    (async () => {
      const cachedCats = await idbGet<Category[]>('categories');
      const cachedSeries = await idbGet<ProductSeries[]>('seriesList');
      const cachedCards = await idbGet<Flashcard[]>('flashcards');
      if (!mounted) return;
      if (cachedCats?.length) setCategories(cachedCats);
      if (cachedSeries?.length) setSeriesList(cachedSeries);
      if (cachedCards?.length) setFlashcards(cachedCards);
      // Persist seed immediately to IndexedDB for offline availability
      await idbSet('categories', cachedCats?.length ? cachedCats : seedRaw.categories);
      await idbSet('seriesList', cachedSeries?.length ? cachedSeries : seedRaw.series);
      await idbSet('flashcards', cachedCards?.length ? cachedCards : seedRaw.flashcards);
      if (mounted) setOfflineReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(LS_KEY + '_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (currentUserId) localStorage.setItem(LS_KEY + '_session', currentUserId);
    else localStorage.removeItem(LS_KEY + '_session');
  }, [currentUserId]);

  useEffect(() => {
    localStorage.setItem(LS_KEY + '_fcprog', JSON.stringify(flashcardProgress));
  }, [flashcardProgress]);

  useEffect(() => {
    localStorage.setItem(LS_KEY + '_recent', JSON.stringify(recentSeriesIds));
  }, [recentSeriesIds]);

  useEffect(() => {
    localStorage.setItem(LS_KEY + '_analytics', JSON.stringify(analytics));
  }, [analytics]);

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  const login = (email: string, password: string) => {
    const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!found) return { ok: false, error: 'Account not found. This is an invite-only B2B platform.' };
    if (found.status === 'suspended') return { ok: false, error: 'This account has been suspended by the administrator.' };
    if (found.password !== password) return { ok: false, error: 'Invalid password.' };
    setCurrentUserId(found.id);
    return { ok: true };
  };

  const logout = () => setCurrentUserId(null);

  const completePasswordChange = (newPassword: string) => {
    if (!currentUser) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id ? { ...u, password: newPassword, mustChangePassword: false } : u
      )
    );
  };

  const recordEvent = (seriesId: string, eventType: AnalyticsEvent['eventType']) => {
    const s = seriesList.find((x) => x.id === seriesId);
    if (eventType === 'view_series') {
      setRecentSeriesIds((prev) => [seriesId, ...prev.filter((id) => id !== seriesId)].slice(0, 6));
    }
    if (!currentUser || !s) return;
    const ev: AnalyticsEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: currentUser.id,
      userEmail: currentUser.email,
      userName: currentUser.fullName,
      tier: currentUser.tier,
      country: currentUser.country,
      seriesId,
      seriesName: s.name,
      eventType,
      createdAt: new Date().toISOString(),
    };
    setAnalytics((prev) => [ev, ...prev]);
  };

  const setCardStatus = (cardId: string, status: FlashcardStatus) => {
    setFlashcardProgress((prev) => ({ ...prev, [cardId]: status }));
  };

  const upsertCategory = (cat: Category) => {
    setCategories((prev) => {
      const next = prev.some((c) => c.id === cat.id)
        ? prev.map((c) => (c.id === cat.id ? cat : c))
        : [...prev, cat];
      idbSet('categories', next);
      return next;
    });
  };

  const upsertSeries = (series: ProductSeries) => {
    setSeriesList((prev) => {
      const next = prev.some((s) => s.id === series.id)
        ? prev.map((s) => (s.id === series.id ? series : s))
        : [series, ...prev];
      idbSet('seriesList', next);
      return next;
    });
  };

  const bulkAddFlashcards = (cards: Flashcard[]) => {
    setFlashcards((prev) => {
      const next = [...prev, ...cards];
      idbSet('flashcards', next);
      return next;
    });
  };

  const inviteUser = (email: string, fullName: string, tier: ResellerTier, country: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'Email already exists.' };
    }
    const tempPassword = 'dh-' + Math.random().toString(36).slice(2, 8);
    const newUser: UserProfile = {
      id: `u-${Date.now()}`,
      email: cleanEmail,
      fullName: fullName.trim() || cleanEmail.split('@')[0],
      password: tempPassword,
      role: 'reseller',
      tier,
      country: country.trim() || 'Global',
      status: 'active',
      mustChangePassword: true,
      createdAt: new Date().toISOString(),
    };
    setUsers((prev) => [...prev, newUser]);
    return { ok: true, tempPassword };
  };

  const updateUser = (userId: string, patch: Partial<UserProfile>) => {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...patch } : u)));
  };

  const resetDemoData = () => {
    setCategories(seedRaw.categories as Category[]);
    setSeriesList(seedRaw.series as ProductSeries[]);
    setFlashcards(seedRaw.flashcards as Flashcard[]);
    idbSet('categories', seedRaw.categories);
    idbSet('seriesList', seedRaw.series);
    idbSet('flashcards', seedRaw.flashcards);
  };

  return (
    <HubContext.Provider
      value={{
        currentUser,
        isOnline,
        offlineReady,
        users,
        categories,
        seriesList,
        flashcards,
        flashcardProgress,
        recentSeriesIds,
        analytics,
        login,
        logout,
        completePasswordChange,
        recordEvent,
        setCardStatus,
        upsertCategory,
        upsertSeries,
        bulkAddFlashcards,
        inviteUser,
        updateUser,
        resetDemoData,
      }}
    >
      {children}
    </HubContext.Provider>
  );
};

export function useHub(): HubContextValue {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error('useHub must be used inside HubProvider');
  return ctx;
}
