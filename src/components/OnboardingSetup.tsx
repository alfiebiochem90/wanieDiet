import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ActivityLevel, Gender, GoalType, UserProfile } from '../types.ts';
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateBMI,
  calculateBMR,
  calculateDailyCalorieTarget,
  calculateMacroTargets,
  calculateTDEE,
} from '../utils/nutrition.ts';

interface OnboardingSetupProps {
  defaultName: string;
  darkMode: boolean;
  onComplete: (profile: Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

export function OnboardingSetup({ defaultName, darkMode, onComplete }: OnboardingSetupProps) {
  const [name, setName] = useState(defaultName || '');
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState(28);
  const [weightKg, setWeightKg] = useState(70);
  const [heightCm, setHeightCm] = useState(170);
  const [targetWeightKg, setTargetWeightKg] = useState(65);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('light');
  const [goal, setGoal] = useState<GoalType>('lose');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bmr = calculateBMR(weightKg, heightCm, age, gender);
  const tdee = calculateTDEE(weightKg, heightCm, age, gender, activityLevel);
  const dailyTarget = calculateDailyCalorieTarget(weightKg, heightCm, age, gender, activityLevel, goal);
  const macros = calculateMacroTargets(dailyTarget, goal);
  const bmi = calculateBMI(weightKg, heightCm);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Sila masukkan nama anda.');
      return;
    }
    setSaving(true);
    try {
      await onComplete({
        name: name.trim(),
        gender,
        age,
        weightKg,
        heightCm,
        targetWeightKg,
        activityLevel,
        goal,
        dailyCalorieTarget: dailyTarget,
        reminderEnabled: true,
        reminderBreakfast: '07:30',
        reminderLunch: '12:30',
        reminderDinner: '19:00',
        reminderWorkout: '17:30',
        reminderWater: true,
        darkMode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#0B1210] text-slate-900 dark:text-slate-100 py-10 px-6 flex items-center justify-center">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696]">Langkah Permulaan</p>
            <h1 className="font-display text-2xl font-bold tracking-tight">Lengkapkan profil tubuh anda</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Kami menggunakan formula Mifflin-St Jeor untuk mengira keperluan kalori harian anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nama Panggilan
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Aiman"
                maxLength={80}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Jantina
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#0E1714] rounded-lg">
                <button
                  type="button"
                  onClick={() => setGender('male')}
                  className={`h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    gender === 'male'
                      ? 'bg-white dark:bg-[#1B2B25] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Lelaki
                </button>
                <button
                  type="button"
                  onClick={() => setGender('female')}
                  className={`h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    gender === 'female'
                      ? 'bg-white dark:bg-[#1B2B25] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Perempuan
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Umur (tahun)
              </label>
              <input
                type="number"
                min={10}
                max={120}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Berat Semasa (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min={20}
                max={400}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Tinggi Badan (cm)
              </label>
              <input
                type="number"
                step="0.5"
                min={80}
                max={260}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Berat Sasaran (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min={20}
                max={400}
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Matlamat Utama
              </label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as GoalType)}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              >
                {(Object.keys(GOAL_LABELS) as GoalType[]).map((k) => (
                  <option key={k} value={k}>
                    {GOAL_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Tahap Aktiviti Mingguan
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              >
                {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {ACTIVITY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <span>{saving ? 'Menyimpan...' : 'Mulakan Pelan Diet'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <aside className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-5">
          <h2 className="font-display text-base font-semibold">Ringkasan Keperluan Kalori</h2>
          <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Sasaran Harian Disyorkan</p>
            <p className="font-mono tabular-nums text-4xl font-semibold text-[#0D7A5F] dark:text-[#34C696] mt-1">
              {dailyTarget.toLocaleString('ms-MY')}{' '}
              <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400">kcal</span>
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Metabolisme Asas (BMR)</span>
              <span className="font-mono tabular-nums font-medium">{bmr} kcal</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Penggunaan Harian (TDEE)</span>
              <span className="font-mono tabular-nums font-medium">{tdee} kcal</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Indeks Jisim Badan (BMI)</span>
              <span className="font-mono tabular-nums font-medium">
                {bmi.bmi} · {bmi.label}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cadangan Makronutrien Harian</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-slate-50 dark:bg-[#0E1714] p-3">
                <p className="font-mono tabular-nums text-base font-semibold">{macros.protein}g</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Protein</p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#0E1714] p-3">
                <p className="font-mono tabular-nums text-base font-semibold">{macros.carbs}g</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Karbo</p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#0E1714] p-3">
                <p className="font-mono tabular-nums text-base font-semibold">{macros.fat}g</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Lemak</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
