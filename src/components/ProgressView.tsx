import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import type { MealEntry, UserProfile, WeightEntry, WorkoutEntry } from '../types.ts';
import {
  calculateBMI,
  formatDateShort,
  getLast7Days,
  getTodayISO,
} from '../utils/nutrition.ts';

interface ProgressViewProps {
  profile: UserProfile;
  meals: MealEntry[];
  workouts: WorkoutEntry[];
  weights: WeightEntry[];
  darkMode: boolean;
  onAddWeight: (date: string, weightKg: number, notes: string) => Promise<void>;
  onDeleteWeight: (id: string) => Promise<void>;
}

export function ProgressView({
  profile,
  meals,
  workouts,
  weights,
  darkMode,
  onAddWeight,
  onDeleteWeight,
}: ProgressViewProps) {
  const today = getTodayISO();
  const [date, setDate] = useState(today);
  const [weightKg, setWeightKg] = useState(
    weights.length > 0 ? weights[weights.length - 1].weightKg : profile.weightKg,
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const sortedWeights = useMemo(
    () => [...weights].sort((a, b) => a.date.localeCompare(b.date)),
    [weights],
  );

  const latestWeight =
    sortedWeights.length > 0
      ? sortedWeights[sortedWeights.length - 1].weightKg
      : profile.weightKg;
  const previousWeight =
    sortedWeights.length > 1 ? sortedWeights[sortedWeights.length - 2].weightKg : null;
  const deltaWeight =
    previousWeight !== null ? Math.round((latestWeight - previousWeight) * 10) / 10 : null;
  const remainingGoal = Math.round((latestWeight - profile.targetWeightKg) * 10) / 10;
  const bmi = calculateBMI(latestWeight, profile.heightCm);

  const weightChartData = sortedWeights.map((w) => ({
    label: formatDateShort(w.date),
    weight: w.weightKg,
    target: profile.targetWeightKg,
  }));

  const calorieChartData = useMemo(() => {
    const days = getLast7Days(today);
    return days.map((d) => {
      const intake = meals
        .filter((m) => m.date === d)
        .reduce((s, m) => s + m.calories, 0);
      const burned = workouts
        .filter((w) => w.date === d && w.status === 'completed')
        .reduce((s, w) => s + w.caloriesBurned, 0);
      return {
        label: formatDateShort(d),
        intake,
        burned,
      };
    });
  }, [meals, workouts, today]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) return;
    setSaving(true);
    try {
      await onAddWeight(date, weightKg, notes.trim());
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  const axisColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? '#1e2c27' : '#e5eae7';
  const tooltipBg = darkMode ? '#121c19' : '#ffffff';
  const tooltipBorder = darkMode ? '#293b34' : '#e2e8f0';

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Kemajuan berat badan mingguan
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Pantau perubahan berat badan berbanding sasaran serta imbangan kalori 7 hari terakhir.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Berat Terkini</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">
            {latestWeight.toFixed(1)} kg
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {deltaWeight === null
              ? 'Rekod pertama'
              : deltaWeight === 0
                ? 'Tiada perubahan'
                : `${deltaWeight > 0 ? '+' : ''}${deltaWeight.toFixed(1)} kg berbanding rekod lalu`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Sasaran Berat</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">
            {profile.targetWeightKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {remainingGoal === 0
              ? 'Sudah dicapai'
              : `${Math.abs(remainingGoal).toFixed(1)} kg ${remainingGoal > 0 ? 'untuk turun' : 'untuk naik'}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">BMI Semasa</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">{bmi.bmi}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{bmi.label}</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jumlah Rekod Timbang</p>
          <p className="font-mono tabular-nums text-2xl font-semibold mt-1">{sortedWeights.length}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Disyorkan 1x seminggu</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold">Graf Berat Badan Mingguan</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Garis putus: sasaran ({profile.targetWeightKg} kg)
            </span>
          </div>

          {weightChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Tambah rekod berat badan pertama anda untuk melihat graf kemajuan.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} stroke={gridColor} />
                  <YAxis
                    domain={['dataMin - 2', 'dataMax + 2']}
                    tick={{ fontSize: 11, fill: axisColor }}
                    stroke={gridColor}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                    formatter={(value: unknown) => [`${value} kg`, 'Berat']}
                  />
                  <ReferenceLine
                    y={profile.targetWeightKg}
                    stroke="#d97706"
                    strokeDasharray="5 5"
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke={darkMode ? '#34C696' : '#0D7A5F'}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Kalori 7 Hari Terakhir</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={calorieChartData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: axisColor }} stroke={gridColor} />
                <YAxis tick={{ fontSize: 11, fill: axisColor }} stroke={gridColor} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="intake"
                  name="Diambil (kcal)"
                  fill={darkMode ? '#34C696' : '#0D7A5F'}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="burned"
                  name="Dibakar (kcal)"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Add Weight Entry + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold">Catat Berat Badan Baharu</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tarikh
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Berat (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min={20}
                max={400}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                required
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nota (pilihan)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              placeholder="Contoh: Timbang pagi sebelum sarapan"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Berat'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Sejarah Timbangan</h2>
          {sortedWeights.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Tiada rekod berat badan lagi.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-4 font-medium">Tarikh</th>
                    <th className="py-2 pr-4 font-medium text-right">Berat</th>
                    <th className="py-2 pr-4 font-medium">Nota</th>
                    <th className="py-2 text-right font-medium">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[...sortedWeights].reverse().map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-3 pr-4 whitespace-nowrap">{formatDateShort(entry.date)}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                        {entry.weightKg.toFixed(1)} kg
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">
                        {entry.notes || '—'}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteWeight(entry.id)}
                          aria-label={`Padam rekod ${entry.date}`}
                          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
