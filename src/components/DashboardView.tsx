import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Dumbbell,
  RefreshCw,
  Scale,
  Utensils,
} from 'lucide-react';
import type {
  AppTab,
  GoogleFitSyncData,
  MealEntry,
  UserProfile,
  WeightEntry,
  WorkoutEntry,
} from '../types.ts';
import {
  GOAL_LABELS,
  MEAL_TYPE_LABELS,
  WORKOUT_CATEGORY_LABELS,
  calculateBMI,
  calculateMacroTargets,
  formatDateShort,
  getTodayISO,
} from '../utils/nutrition.ts';

interface DashboardViewProps {
  profile: UserProfile;
  meals: MealEntry[];
  workouts: WorkoutEntry[];
  weights: WeightEntry[];
  fitConnected: boolean;
  fitData: GoogleFitSyncData | null;
  fitSyncing: boolean;
  onSyncFit: () => Promise<void>;
  onNavigate: (tab: AppTab, openCamera?: boolean) => void;
  onCompleteWorkout: (w: WorkoutEntry) => Promise<void>;
}

export function DashboardView({
  profile,
  meals,
  workouts,
  weights,
  fitConnected,
  fitData,
  fitSyncing,
  onSyncFit,
  onNavigate,
  onCompleteWorkout,
}: DashboardViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const today = getTodayISO();

  const todayMeals = meals.filter((m) => m.date === today);
  const todayWorkouts = workouts.filter((w) => w.date === today);

  const consumed = todayMeals.reduce((sum, m) => sum + m.calories, 0);
  const burnedWorkouts = todayWorkouts
    .filter((w) => w.status === 'completed')
    .reduce((sum, w) => sum + w.caloriesBurned, 0);
  const burned = burnedWorkouts;

  const target = profile.dailyCalorieTarget;
  const netRemaining = target + burned - consumed;
  const progressRatio = Math.min(1, consumed / Math.max(1, target + burned));
  const ringRadius = 62;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const macroTargets = calculateMacroTargets(target, profile.goal);
  const totalProtein = Math.round(todayMeals.reduce((s, m) => s + m.protein, 0));
  const totalCarbs = Math.round(todayMeals.reduce((s, m) => s + m.carbs, 0));
  const totalFat = Math.round(todayMeals.reduce((s, m) => s + m.fat, 0));
  const totalFiber = Math.round(todayMeals.reduce((s, m) => s + m.fiber, 0));

  const latestWeight =
    weights.length > 0 ? weights[weights.length - 1].weightKg : profile.weightKg;
  const bmi = calculateBMI(latestWeight, profile.heightCm);
  const diffToGoal = Math.round((latestWeight - profile.targetWeightKg) * 10) / 10;

  return (
    <div className="space-y-8">
      {/* Main Hero Overview Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatDateShort(today)} · {GOAL_LABELS[profile.goal]}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Hai, {profile.name}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('meals', true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Imbas Makanan</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-7">
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg className="w-40 h-40 -rotate-90" viewBox="0 0 156 156" aria-hidden="true">
                <circle
                  cx="78"
                  cy="78"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-slate-100 dark:text-[#1D2D27]"
                />
                <circle
                  cx="78"
                  cy="78"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className={
                    netRemaining < 0
                      ? 'text-amber-500 transition-all duration-300'
                      : 'text-[#0D7A5F] dark:text-[#34C696] transition-all duration-300'
                  }
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  {Math.abs(netRemaining).toLocaleString('ms-MY')}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {netRemaining >= 0 ? 'kcal baki' : 'kcal lebih'}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full grid grid-cols-3 gap-4 text-center sm:text-left">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Sasaran</p>
                <p className="font-mono tabular-nums text-xl font-semibold">
                  {target.toLocaleString('ms-MY')}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">kcal/hari</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Diambil</p>
                <p className="font-mono tabular-nums text-xl font-semibold text-[#0D7A5F] dark:text-[#34C696]">
                  {consumed.toLocaleString('ms-MY')}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {todayMeals.length} hidangan
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Dibakar</p>
                <p className="font-mono tabular-nums text-xl font-semibold text-amber-600 dark:text-amber-400">
                  {burned.toLocaleString('ms-MY')}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">senaman</p>
              </div>
            </div>
          </div>

          {/* Macro distribution bars */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-slate-100 dark:border-slate-800/80">
            {[
              { label: 'Protein', val: totalProtein, goal: macroTargets.protein, color: 'bg-[#0D7A5F] dark:bg-[#34C696]' },
              { label: 'Karbohidrat', val: totalCarbs, goal: macroTargets.carbs, color: 'bg-sky-600 dark:bg-sky-400' },
              { label: 'Lemak', val: totalFat, goal: macroTargets.fat, color: 'bg-amber-500 dark:bg-amber-400' },
              { label: 'Serat', val: totalFiber, goal: macroTargets.fiber, color: 'bg-teal-600 dark:bg-teal-400' },
            ].map((m) => {
              const pct = Math.min(100, Math.round((m.val / Math.max(1, m.goal)) * 100));
              return (
                <div key={m.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">{m.label}</span>
                    <span className="font-mono tabular-nums font-medium">
                      {m.val}/{m.goal}g
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#1D2D27] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.color} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] flex flex-col">
          <div className="relative flex-1 min-h-[200px]">
            {!heroFailed ? (
              <img
                src="/src/assets/images/hero_balanced_bowl_1798823837521.jpg"
                alt="Hidangan seimbang harian bersama sayur hijau dan protein"
                referrerPolicy="no-referrer"
                onError={() => setHeroFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-[#12241e] dark:to-[#0d1613] flex items-center justify-center p-6">
                <Utensils className="w-8 h-8 text-[#0D7A5F]/50" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-5 text-white">
              <p className="text-xs text-white/80">Gizi Seimbang · Suku-Suku Separuh</p>
              <p className="font-display text-lg font-semibold leading-snug mt-1">
                Perlukan idea hidangan sihat mengikut baki kalori anda?
              </p>
              <button
                type="button"
                onClick={() => onNavigate('meals')}
                className="mt-3 self-start inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:underline"
              >
                <span>Lihat cadangan makanan</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-column KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Berat Semasa</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">
            {latestWeight.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-500">kg</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            BMI {bmi.bmi} · {bmi.label}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Berat Sasaran</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">
            {profile.targetWeightKg.toFixed(1)} <span className="text-xs font-sans font-normal text-slate-500">kg</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {diffToGoal === 0
              ? 'Sasaran dicapai'
              : `${Math.abs(diffToGoal).toFixed(1)} kg lagi`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('workouts')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400">Senaman Hari Ini</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">
            {todayWorkouts.filter((w) => w.status === 'completed').length}/
            {todayWorkouts.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {todayWorkouts.reduce((s, w) => s + w.durationMin, 0)} minit dijadualkan
          </p>
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">Google Fit</p>
            {fitConnected && (
              <button
                type="button"
                onClick={onSyncFit}
                disabled={fitSyncing}
                aria-label="Segerak Google Fit"
                className="text-xs text-[#0D7A5F] dark:text-[#34C696] inline-flex items-center gap-1 hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${fitSyncing ? 'animate-spin' : ''}`} />
                Segerak
              </button>
            )}
          </div>
          {fitConnected && fitData ? (
            <>
              <p className="font-mono tabular-nums text-2xl font-semibold mt-1">
                {fitData.steps.toLocaleString('ms-MY')}{' '}
                <span className="text-xs font-sans font-normal text-slate-500">langkah</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {fitData.activeMinutes} min aktif · {fitData.caloriesExpended} kcal
              </p>
            </>
          ) : fitConnected ? (
            <button
              type="button"
              onClick={onSyncFit}
              className="mt-2 text-left text-sm font-medium text-[#0D7A5F] dark:text-[#34C696] hover:underline"
            >
              Tekan untuk tarik data terkini
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="mt-2 text-left text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-[#0D7A5F] dark:hover:text-[#34C696] transition-colors"
            >
              Sambung Google Fit →
            </button>
          )}
        </div>
      </section>

      {/* Quick lists: Today's meals & workouts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold">Rekod Makanan Hari Ini</h2>
            <button
              type="button"
              onClick={() => onNavigate('meals')}
              className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696] hover:underline whitespace-nowrap"
            >
              Urus semua
            </button>
          </div>
          {todayMeals.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Belum ada makanan dicatat untuk hari ini.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('meals', true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#192622]"
              >
                <Camera className="w-3.5 h-3.5" />
                Imbas atau tambah makanan
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayMeals.slice(0, 5).map((meal) => (
                <li key={meal.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{meal.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {MEAL_TYPE_LABELS[meal.mealType]} · {meal.portion}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-medium whitespace-nowrap shrink-0">
                    {meal.calories} kcal
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold">Jadual Senaman Hari Ini</h2>
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696] hover:underline whitespace-nowrap"
            >
              Buka jadual
            </button>
          </div>
          {todayWorkouts.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Tiada sesi senaman dijadualkan hari ini.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('workouts')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#192622]"
              >
                <Dumbbell className="w-3.5 h-3.5" />
                Tambah jadual senaman
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayWorkouts.map((wk) => (
                <li key={wk.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{wk.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {WORKOUT_CATEGORY_LABELS[wk.category]} · {wk.scheduledTime} · {wk.durationMin} min
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-xs font-medium text-amber-600 dark:text-amber-400">
                      -{wk.caloriesBurned} kcal
                    </span>
                    {wk.status === 'planned' ? (
                      <button
                        type="button"
                        onClick={() => onCompleteWorkout(wk)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-[#0D7A5F] dark:text-[#34C696] text-xs font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        Selesai
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A5F] dark:text-[#34C696]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Selesai
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Subtle quick action bar */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#192622] transition-colors"
        >
          <Scale className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-[#34C696]" />
          Catat berat mingguan
        </button>
        <button
          type="button"
          onClick={() => onNavigate('workouts')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#192622] transition-colors"
        >
          <Dumbbell className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-[#34C696]" />
          Log senaman baharu
        </button>
      </div>
    </div>
  );
}
