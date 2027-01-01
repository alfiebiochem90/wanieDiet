import { useEffect, useRef, useState } from 'react';
import { Bell, LogOut, Moon, RefreshCw, Sun, Unlink } from 'lucide-react';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin.ts';
import { InstallAppCard } from './InstallAppCard.tsx';
import type {
  ActivityLevel,
  Gender,
  GoalType,
  GoogleFitSyncData,
  UserProfile,
} from '../types.ts';
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateBMR,
  calculateDailyCalorieTarget,
  calculateTDEE,
} from '../utils/nutrition.ts';

interface ProfileViewProps {
  profile: UserProfile;
  userEmail: string | null;
  darkMode: boolean;
  fitConfigured: boolean;
  fitConnected: boolean;
  fitData: GoogleFitSyncData | null;
  fitSyncing: boolean;
  onToggleDark: () => void;
  onSaveProfile: (updates: Partial<Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onFitConnected: () => Promise<void>;
  onFitSync: () => Promise<void>;
  onFitDisconnect: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  profile,
  userEmail,
  darkMode,
  fitConfigured,
  fitConnected,
  fitData,
  fitSyncing,
  onToggleDark,
  onSaveProfile,
  onFitConnected,
  onFitSync,
  onFitDisconnect,
  onSignOut,
}: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [age, setAge] = useState(profile.age);
  const [weightKg, setWeightKg] = useState(profile.weightKg);
  const [heightCm, setHeightCm] = useState(profile.heightCm);
  const [targetWeightKg, setTargetWeightKg] = useState(profile.targetWeightKg);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [goal, setGoal] = useState<GoalType>(profile.goal);

  const [reminderEnabled, setReminderEnabled] = useState(profile.reminderEnabled);
  const [reminderBreakfast, setReminderBreakfast] = useState(profile.reminderBreakfast);
  const [reminderLunch, setReminderLunch] = useState(profile.reminderLunch);
  const [reminderDinner, setReminderDinner] = useState(profile.reminderDinner);
  const [reminderWorkout, setReminderWorkout] = useState(profile.reminderWorkout);
  const [reminderWater, setReminderWater] = useState(profile.reminderWater);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  // Google Fit OAuth popup state
  const [fitConnecting, setFitConnecting] = useState(false);
  const [fitError, setFitError] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setFitConnecting(false);
        setFitError(null);
        void onFitConnected();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setFitConnecting(false);
        setFitError(event.data.error || 'Sambungan Google Fit gagal.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onFitConnected]);

  const bmr = calculateBMR(weightKg, heightCm, age, gender);
  const tdee = calculateTDEE(weightKg, heightCm, age, gender, activityLevel);
  const recommendedTarget = calculateDailyCalorieTarget(
    weightKg,
    heightCm,
    age,
    gender,
    activityLevel,
    goal,
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveProfile({
        name: name.trim() || profile.name,
        gender,
        age,
        weightKg,
        heightCm,
        targetWeightKg,
        activityLevel,
        goal,
        dailyCalorieTarget: recommendedTarget,
        reminderEnabled,
        reminderBreakfast,
        reminderLunch,
        reminderDinner,
        reminderWorkout,
        reminderWater,
      });
      setSaveMessage('Profil dan tetapan peringatan berjaya dikemas kini.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  const requestNotifPermission = async () => {
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  const handleConnectFit = async () => {
    setFitError(null);
    setFitConnecting(true);
    try {
      const resp = await fetch('/api/google-fit/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Tidak dapat memulakan sambungan Google Fit.');
      }

      const popup = window.open(data.url, 'google_fit_oauth', 'width=600,height=700');
      if (!popup) {
        setFitConnecting(false);
        setFitError('Sila benarkan pop-up pelayar untuk menyambung Google Fit.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setFitConnecting(false);
        try {
          const st = await fetch('/api/google-fit/status', { credentials: 'include' });
          if (st.ok) {
            const j = (await st.json()) as { connected?: boolean };
            if (j.connected) await onFitConnected();
          }
        } catch {
          // ignore
        }
      }, 500);
    } catch (err) {
      setFitConnecting(false);
      setFitError(err instanceof Error ? err.message : 'Ralat Google Fit OAuth.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Profil & Tetapan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {userEmail ? `Akaun: ${userEmail}` : 'Urus profil badan, notifikasi harian dan integrasi.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C19] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192622]"
        >
          <LogOut className="w-4 h-4" />
          Log keluar
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 space-y-6"
        >
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-5">
            <h2 className="font-display text-base font-semibold">Profil Fizikal & Kiraan Kalori</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Jantina
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                >
                  <option value="male">Lelaki</option>
                  <option value="female">Perempuan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Umur (tahun)
                </label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Berat Badan (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={20}
                  max={400}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tinggi Badan (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={80}
                  max={260}
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Berat Sasaran (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={20}
                  max={400}
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Matlamat
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as GoalType)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                >
                  {(Object.keys(GOAL_LABELS) as GoalType[]).map((k) => (
                    <option key={k} value={k}>
                      {GOAL_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tahap Aktiviti
                </label>
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                >
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {ACTIVITY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4 text-center sm:text-left">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">BMR</p>
                <p className="font-mono tabular-nums text-base font-semibold">{bmr} kcal</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">TDEE</p>
                <p className="font-mono tabular-nums text-base font-semibold">{tdee} kcal</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Sasaran Baharu</p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#0D7A5F] dark:text-[#34C696]">
                  {recommendedTarget} kcal
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#0D7A5F] dark:text-[#34C696]" />
                <h2 className="font-display text-base font-semibold">Notifikasi Pengingat Harian</h2>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#0D7A5F]"
                />
                Aktif
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Sarapan</label>
                <input
                  type="time"
                  value={reminderBreakfast}
                  onChange={(e) => setReminderBreakfast(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Tengah Hari</label>
                <input
                  type="time"
                  value={reminderLunch}
                  onChange={(e) => setReminderLunch(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Senaman</label>
                <input
                  type="time"
                  value={reminderWorkout}
                  onChange={(e) => setReminderWorkout(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Malam</label>
                <input
                  type="time"
                  value={reminderDinner}
                  onChange={(e) => setReminderDinner(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderWater}
                  onChange={(e) => setReminderWater(e.target.checked)}
                  className="w-4 h-4 accent-[#0D7A5F]"
                />
                Peringatan minum air setiap 2 jam (08:00–20:00)
              </label>

              {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
                <button
                  type="button"
                  onClick={requestNotifPermission}
                  className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696] hover:underline"
                >
                  Benarkan notifikasi pelayar
                </button>
              )}
              {notifStatus === 'granted' && (
                <span className="text-xs text-[#0D7A5F] dark:text-[#34C696]">
                  Notifikasi pelayar dibenarkan
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
            </button>
            {saveMessage && (
              <span className="text-xs text-[#0D7A5F] dark:text-[#34C696]" role="status">
                {saveMessage}
              </span>
            )}
          </div>
        </form>

        <div className="lg:col-span-5 space-y-6">
          {/* Dark Mode */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-semibold">Mod Gelap</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sesuaikan paparan antara mod cerah dan gelap.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleDark}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1714] text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#192622] transition-colors shrink-0"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Mod Cerah' : 'Mod Gelap'}</span>
            </button>
          </div>

          {/* Google Fit Sync */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold">Sinkronisasi Google Fit</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Tarik langkah harian, minit aktif, kalori dibakar dan berat badan terkini daripada
                akaun Google Fit anda serta hantar sesi senaman selesai terus ke Google Fit.
              </p>
            </div>

            {!fitConfigured && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300 space-y-1.5">
                <p className="font-semibold">Persediaan Google Fit diperlukan</p>
                <p className="leading-relaxed">
                  Tetapkan <code className="font-mono">GOOGLE_FIT_CLIENT_ID</code> dan{' '}
                  <code className="font-mono">GOOGLE_FIT_CLIENT_SECRET</code> dalam panel{' '}
                  <strong>Settings &gt; Secrets</strong> dengan URI panggil balik:
                </p>
                <p className="font-mono break-all text-[11px] bg-white/70 dark:bg-black/30 rounded px-2 py-1">
                  {`${window.location.origin}/auth/callback`}
                </p>
              </div>
            )}

            {fitConnected ? (
              <div className="space-y-4">
                <div className="rounded-lg bg-slate-50 dark:bg-[#0E1714] p-4 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="font-mono tabular-nums text-lg font-semibold">
                      {fitData ? fitData.steps.toLocaleString('ms-MY') : '—'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Langkah</p>
                  </div>
                  <div>
                    <p className="font-mono tabular-nums text-lg font-semibold">
                      {fitData ? fitData.activeMinutes : '—'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Min Aktif</p>
                  </div>
                  <div>
                    <p className="font-mono tabular-nums text-lg font-semibold">
                      {fitData ? fitData.caloriesExpended : '—'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">kcal</p>
                  </div>
                </div>
                {fitData && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Disegerak terakhir:{' '}
                    {new Date(fitData.syncedAt).toLocaleTimeString('ms-MY', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {fitData.latestWeightKg !== null ? ` · Berat Fit: ${fitData.latestWeightKg} kg` : ''}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={fitSyncing}
                    onClick={onFitSync}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-xs font-medium disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${fitSyncing ? 'animate-spin' : ''}`} />
                    {fitSyncing ? 'Menyegerak...' : 'Segerak Sekarang'}
                  </button>
                  <button
                    type="button"
                    onClick={onFitDisconnect}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192622]"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Putuskan
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={fitConnecting || !fitConfigured}
                onClick={handleConnectFit}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${fitConnecting ? 'animate-spin' : ''}`} />
                <span>{fitConnecting ? 'Menyambung...' : 'Sambung Google Fit'}</span>
              </button>
            )}

            {fitError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {fitError}
              </p>
            )}
          </div>

          <InstallAppCard />
        </div>
      </div>
    </div>
  );
}
