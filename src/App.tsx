/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Download,
  Dumbbell,
  Home,
  LineChart,
  Moon,
  Sun,
  User as UserIcon,
  Utensils,
} from 'lucide-react';
import {
  auth,
  logoutUser,
  signInWithGoogle,
  testConnection,
} from './firebase.ts';
import {
  addMeal,
  addWeightEntry,
  addWorkout,
  createUserProfile,
  fetchMeals,
  fetchUserProfile,
  fetchWeights,
  fetchWorkouts,
  removeMeal,
  removeWeightEntry,
  removeWorkout,
  updateUserProfile,
  updateWorkout,
} from './services/firestoreService.ts';
import type {
  AppTab,
  GoogleFitSyncData,
  MealEntry,
  UserProfile,
  WeightEntry,
  WorkoutEntry,
} from './types.ts';
import { getTodayISO } from './utils/nutrition.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { SignedOutLanding } from './components/SignedOutLanding.tsx';
import { OnboardingSetup } from './components/OnboardingSetup.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { MealsView } from './components/MealsView.tsx';
import { WorkoutsView } from './components/WorkoutsView.tsx';
import { ProgressView } from './components/ProgressView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { ReminderBanner } from './components/ReminderBanner.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { usePWAInstall } from './hooks/usePWAInstall.ts';

function NutriLangkahApp() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('nutrilangkah_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [mealInitialSubTab, setMealInitialSubTab] = useState<'log' | 'camera' | 'suggest'>('log');
  const { isInstallable, isInstalled, install: triggerInstall } = usePWAInstall();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const cameraParam = params.get('camera');
    if (tabParam === 'meals') {
      setActiveTab('meals');
      if (cameraParam === '1') setMealInitialSubTab('camera');
    } else if (tabParam === 'workouts' || tabParam === 'progress' || tabParam === 'profile') {
      setActiveTab(tabParam);
    }
  }, []);

  // Google Fit state
  const [fitConfigured, setFitConfigured] = useState(false);
  const [fitConnected, setFitConnected] = useState(false);
  const [fitData, setFitData] = useState<GoogleFitSyncData | null>(null);
  const [fitSyncing, setFitSyncing] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('nutrilangkah_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    void testConnection();
  }, []);

  const refreshFitStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/google-fit/status', { credentials: 'include' });
      if (!resp.ok) return;
      const data = (await resp.json()) as { configured?: boolean; connected?: boolean };
      setFitConfigured(Boolean(data.configured));
      setFitConnected(Boolean(data.connected));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshFitStatus();
  }, [refreshFitStatus]);

  const loadAllUserData = useCallback(async (uid: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const userProfile = await fetchUserProfile(uid);
      setProfile(userProfile);
      if (userProfile) {
        setDarkMode(userProfile.darkMode);
        const [mList, wList, wtList] = await Promise.all([
          fetchMeals(uid),
          fetchWorkouts(uid),
          fetchWeights(uid),
        ]);
        setMeals(mList);
        setWorkouts(wList);
        setWeights(wtList);
      } else {
        setMeals([]);
        setWorkouts([]);
        setWeights([]);
      }
    } catch (err) {
      console.error('Data load error:', err);
      setDataError('Gagal memuatkan data anda. Sila cuba muat semula halaman.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsCheckingAuth(false);
      if (currentUser) {
        void loadAllUserData(currentUser.uid);
      } else {
        setProfile(null);
        setMeals([]);
        setWorkouts([]);
        setWeights([]);
      }
    });
    return unsubscribe;
  }, [loadAllUserData]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      setAuthNotice('Log masuk dibatalkan atau disekat. Sila benarkan pop-up dan cuba semula.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    setProfile(null);
    setMeals([]);
    setWorkouts([]);
    setWeights([]);
  };

  const handleToggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (user && profile) {
      setProfile({ ...profile, darkMode: next });
      void updateUserProfile(user.uid, { darkMode: next });
    }
  };

  const handleCompleteOnboarding = async (
    newProfile: Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const saved = await createUserProfile(user.uid, newProfile);
    setProfile(saved);
    const initialWeight = await addWeightEntry(user.uid, {
      date: getTodayISO(),
      weightKg: newProfile.weightKg,
      notes: 'Berat permulaan',
    });
    setWeights([initialWeight]);
  };

  const handleNavigate = (tab: AppTab, openCamera = false) => {
    if (tab === 'meals') {
      setMealInitialSubTab(openCamera ? 'camera' : 'log');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddMeal = async (entry: Omit<MealEntry, 'id' | 'ownerId' | 'createdAt'>) => {
    if (!user) return;
    const saved = await addMeal(user.uid, entry);
    setMeals((prev) => [saved, ...prev]);
  };

  const handleDeleteMeal = async (id: string) => {
    if (!user) return;
    await removeMeal(user.uid, id);
    setMeals((prev) => prev.filter((m) => m.id !== id));
  };

  const handleAddWorkout = async (
    entry: Omit<WorkoutEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const saved = await addWorkout(user.uid, entry);
    setWorkouts((prev) => [saved, ...prev]);
  };

  const handleCompleteWorkout = async (wk: WorkoutEntry) => {
    if (!user) return;
    await updateWorkout(user.uid, wk.id, { status: 'completed' });
    setWorkouts((prev) =>
      prev.map((w) => (w.id === wk.id ? { ...w, status: 'completed' } : w)),
    );
  };

  const handleDeleteWorkout = async (id: string) => {
    if (!user) return;
    await removeWorkout(user.uid, id);
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  };

  const handleAddWeight = async (date: string, weightKg: number, notes: string) => {
    if (!user || !profile) return;
    const saved = await addWeightEntry(user.uid, { date, weightKg, notes });
    setWeights((prev) => [...prev, saved].sort((a, b) => a.date.localeCompare(b.date)));
    await updateUserProfile(user.uid, { weightKg });
    setProfile({ ...profile, weightKg });
  };

  const handleDeleteWeight = async (id: string) => {
    if (!user) return;
    await removeWeightEntry(user.uid, id);
    setWeights((prev) => prev.filter((w) => w.id !== id));
  };

  const handleSaveProfile = async (
    updates: Partial<Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => {
    if (!user || !profile) return;
    await updateUserProfile(user.uid, updates);
    setProfile({ ...profile, ...updates });
  };

  // Google Fit handlers
  const handleFitSync = useCallback(async () => {
    setFitSyncing(true);
    try {
      const resp = await fetch('/api/google-fit/sync', {
        method: 'POST',
        credentials: 'include',
      });
      if (resp.status === 401) {
        setFitConnected(false);
        setFitData(null);
        return;
      }
      if (!resp.ok) throw new Error('Gagal menyegerak Google Fit.');
      const data = (await resp.json()) as GoogleFitSyncData;
      setFitData(data);
    } finally {
      setFitSyncing(false);
    }
  }, []);

  const handleFitConnected = useCallback(async () => {
    await refreshFitStatus();
    await handleFitSync();
  }, [refreshFitStatus, handleFitSync]);

  const handleFitDisconnect = async () => {
    await fetch('/api/google-fit/logout', {
      method: 'POST',
      credentials: 'include',
    });
    setFitConnected(false);
    setFitData(null);
  };

  const handlePushWorkoutToFit = async (wk: WorkoutEntry) => {
    if (!user) return;
    const resp = await fetch('/api/google-fit/push-workout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: wk.id,
        title: wk.title,
        category: wk.category,
        durationMin: wk.durationMin,
        date: wk.date,
        scheduledTime: wk.scheduledTime,
      }),
    });
    if (resp.status === 401) {
      setFitConnected(false);
      throw new Error('Sesi Google Fit tamat tempoh. Sila sambung semula.');
    }
    if (!resp.ok) {
      const err = (await resp.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Gagal menghantar senaman ke Google Fit.');
    }
    await updateWorkout(user.uid, wk.id, { syncedToFit: true });
    setWorkouts((prev) =>
      prev.map((w) => (w.id === wk.id ? { ...w, syncedToFit: true } : w)),
    );
  };

  if (isCheckingAuth || (user && loadingData && !profile)) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#0B1210] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            WanieyDietss
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Memuatkan data anda...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutLanding
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        notice={authNotice}
        darkMode={darkMode}
        onToggleDark={handleToggleDark}
      />
    );
  }

  if (!profile) {
    return (
      <OnboardingSetup
        defaultName={user.displayName?.split(' ')[0] || ''}
        darkMode={darkMode}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: 'Ringkasan', icon: Home },
    { id: 'meals', label: 'Makanan', icon: Utensils },
    { id: 'workouts', label: 'Senaman', icon: Dumbbell },
    { id: 'progress', label: 'Kemajuan', icon: LineChart },
    { id: 'profile', label: 'Profil', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#0B1210] text-slate-900 dark:text-slate-100 pb-20 lg:pb-12">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F6F8F7]/90 dark:bg-[#0B1210]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            WanieyDietss
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#0D7A5F] dark:border-[#34C696] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={triggerInstall}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pasang</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleDark}
              aria-label={darkMode ? 'Tukar ke mod cerah' : 'Tukar ke mod gelap'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192622] transition-colors shrink-0"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {dataError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm text-rose-700 dark:text-rose-300"
          >
            {dataError}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            meals={meals}
            workouts={workouts}
            weights={weights}
            fitConnected={fitConnected}
            fitData={fitData}
            fitSyncing={fitSyncing}
            onSyncFit={handleFitSync}
            onNavigate={handleNavigate}
            onCompleteWorkout={handleCompleteWorkout}
          />
        )}

        {activeTab === 'meals' && (
          <MealsView
            profile={profile}
            meals={meals}
            initialSubTab={mealInitialSubTab}
            onAddMeal={handleAddMeal}
            onDeleteMeal={handleDeleteMeal}
          />
        )}

        {activeTab === 'workouts' && (
          <WorkoutsView
            profile={profile}
            workouts={workouts}
            fitConnected={fitConnected}
            onAddWorkout={handleAddWorkout}
            onCompleteWorkout={handleCompleteWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            onPushToFit={handlePushWorkoutToFit}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            profile={profile}
            meals={meals}
            workouts={workouts}
            weights={weights}
            darkMode={darkMode}
            onAddWeight={handleAddWeight}
            onDeleteWeight={handleDeleteWeight}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            userEmail={user.email}
            darkMode={darkMode}
            fitConfigured={fitConfigured}
            fitConnected={fitConnected}
            fitData={fitData}
            fitSyncing={fitSyncing}
            onToggleDark={handleToggleDark}
            onSaveProfile={handleSaveProfile}
            onFitConnected={handleFitConnected}
            onFitSync={handleFitSync}
            onFitDisconnect={handleFitDisconnect}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Navigasi mudah alih"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0E1614]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#0D7A5F] dark:text-[#34C696]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <ReminderBanner profile={profile} />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NutriLangkahApp />
    </ErrorBoundary>
  );
}
