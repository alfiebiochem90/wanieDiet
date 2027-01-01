import { useState } from 'react';
import { CheckCircle2, CloudUpload, Plus, Trash2 } from 'lucide-react';
import type {
  UserProfile,
  WorkoutCategory,
  WorkoutEntry,
  WorkoutIntensity,
  WorkoutStatus,
} from '../types.ts';
import {
  EXERCISE_PRESETS,
  INTENSITY_LABELS,
  WORKOUT_CATEGORY_LABELS,
  estimateCaloriesBurned,
  formatDateShort,
  formatDayLabel,
  getDateOffsetISO,
  getTodayISO,
  getWeekStartISO,
} from '../utils/nutrition.ts';

interface WorkoutsViewProps {
  profile: UserProfile;
  workouts: WorkoutEntry[];
  fitConnected: boolean;
  onAddWorkout: (entry: Omit<WorkoutEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCompleteWorkout: (w: WorkoutEntry) => Promise<void>;
  onDeleteWorkout: (id: string) => Promise<void>;
  onPushToFit: (w: WorkoutEntry) => Promise<void>;
}

export function WorkoutsView({
  profile,
  workouts,
  fitConnected,
  onAddWorkout,
  onCompleteWorkout,
  onDeleteWorkout,
  onPushToFit,
}: WorkoutsViewProps) {
  const today = getTodayISO();
  const weekStart = getWeekStartISO(today);
  const weekDates = Array.from({ length: 7 }, (_, i) => getDateOffsetISO(weekStart, i));

  const [selectedDate, setSelectedDate] = useState(today);
  const [title, setTitle] = useState('Joging Taman');
  const [category, setCategory] = useState<WorkoutCategory>('cardio');
  const [durationMin, setDurationMin] = useState(30);
  const [intensity, setIntensity] = useState<WorkoutIntensity>('medium');
  const [scheduledTime, setScheduledTime] = useState('17:30');
  const [status, setStatus] = useState<WorkoutStatus>('planned');
  const [manualBurn, setManualBurn] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const estimatedBurn = estimateCaloriesBurned(
    category,
    intensity,
    durationMin,
    profile.weightKg,
    title,
  );
  const effectiveBurn = manualBurn.trim()
    ? Math.max(0, Math.round(Number(manualBurn) || 0))
    : estimatedBurn;

  const dayWorkouts = workouts.filter((w) => w.date === selectedDate);
  const weekCompleted = workouts.filter(
    (w) => weekDates.includes(w.date) && w.status === 'completed',
  );
  const totalWeekMinutes = weekCompleted.reduce((s, w) => s + w.durationMin, 0);
  const totalWeekBurn = weekCompleted.reduce((s, w) => s + w.caloriesBurned, 0);

  const applyPreset = (presetTitle: string) => {
    const found = EXERCISE_PRESETS.find((p) => p.title === presetTitle);
    if (!found) return;
    setTitle(found.title);
    setCategory(found.category);
    setDurationMin(found.defaultDuration);
    setManualBurn('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await onAddWorkout({
        date: selectedDate,
        title: title.trim(),
        category,
        durationMin,
        caloriesBurned: effectiveBurn,
        intensity,
        scheduledTime,
        status,
        notes: notes.trim(),
        syncedToFit: false,
      });
      setNotes('');
      setManualBurn('');
      setFeedback('Senaman berjaya disimpan ke jadual anda.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyimpan senaman.');
    } finally {
      setSaving(false);
    }
  };

  const handlePush = async (w: WorkoutEntry) => {
    setSyncingId(w.id);
    setFeedback(null);
    try {
      await onPushToFit(w);
      setFeedback(`"${w.title}" berjaya dihantar ke Google Fit.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menyegerak ke Google Fit.');
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner header */}
      <section className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] relative min-h-[168px] flex items-end">
        {!bannerFailed && (
          <img
            src="/src/assets/images/workout_active_scene_1798823837707.jpg"
            alt="Laluan joging pagi di taman hijau"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/15" />
        <div className="relative z-10 w-full p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
          <div className="space-y-1">
            <p className="text-xs text-white/80">Jadual & Rekod Senaman Mingguan</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Rancang olahraga & kalori terbakar
            </h1>
          </div>
          <div className="flex items-center gap-6 shrink-0">
            <div>
              <p className="text-[11px] text-white/75">Minggu Ini</p>
              <p className="font-mono tabular-nums text-xl font-semibold">{totalWeekMinutes} min</p>
            </div>
            <div>
              <p className="text-[11px] text-white/75">Kalori Dibakar</p>
              <p className="font-mono tabular-nums text-xl font-semibold">
                {totalWeekBurn.toLocaleString('ms-MY')} kcal
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Week Day Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {weekDates.map((d) => {
          const count = workouts.filter((w) => w.date === d).length;
          const active = d === selectedDate;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDate(d)}
              className={`min-h-[54px] min-w-[84px] px-3 py-2 rounded-xl border text-center transition-colors shrink-0 ${
                active
                  ? 'border-[#0D7A5F] bg-[#0D7A5F] text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192622]'
              }`}
            >
              <p className="text-xs font-medium whitespace-nowrap">{formatDayLabel(d)}</p>
              <p
                className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                  active ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {count} sesi
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-5"
        >
          <div>
            <h2 className="font-display text-base font-semibold">
              Tambah Senaman ({formatDateShort(selectedDate)})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Anggaran kalori dikira berdasarkan berat badan semasa ({profile.weightKg} kg)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EXERCISE_PRESETS.slice(0, 6).map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => applyPreset(preset.title)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  title === preset.title
                    ? 'border-[#0D7A5F] bg-emerald-50 dark:bg-emerald-950/60 text-[#0D7A5F] dark:text-[#34C696]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#192622]'
                }`}
              >
                {preset.title}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenis / Nama Senaman
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                required
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/40"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                >
                  {(Object.keys(WORKOUT_CATEGORY_LABELS) as WorkoutCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {WORKOUT_CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Intensiti
                </label>
                <select
                  value={intensity}
                  onChange={(e) => setIntensity(e.target.value as WorkoutIntensity)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                >
                  {(Object.keys(INTENSITY_LABELS) as WorkoutIntensity[]).map((k) => (
                    <option key={k} value={k}>
                      {INTENSITY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tempoh (minit)
                </label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Math.max(1, Number(e.target.value)))}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Masa Jadual
                </label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kalori Dibakar (pilihan)
                </label>
                <input
                  type="number"
                  min={0}
                  max={6000}
                  value={manualBurn}
                  onChange={(e) => setManualBurn(e.target.value)}
                  placeholder={`Anggaran: ${estimatedBurn}`}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as WorkoutStatus)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                >
                  <option value="planned">Dirancang</option>
                  <option value="completed">Sudah selesai</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nota Ringkas
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
                placeholder="Contoh: 3 pusingan litar taman, rasa bertenaga"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Anggaran Pembakaran</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-amber-600 dark:text-amber-400">
                {effectiveBurn} kcal
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
          {feedback && (
            <p className="text-xs text-[#0D7A5F] dark:text-[#34C696]" role="status">
              {feedback}
            </p>
          )}
        </form>

        {/* List for Selected Date */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold">
              Senarai Sesi · {formatDateShort(selectedDate)}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {dayWorkouts.reduce((s, w) => s + w.caloriesBurned, 0)} kcal jumlah
            </span>
          </div>

          {dayWorkouts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Tiada senaman direkod pada hari ini
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gunakan borang di sebelah untuk menjadualkan atau mencatat senaman yang sudah dilakukan.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {dayWorkouts.map((wk) => (
                <li key={wk.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{wk.title}</p>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {wk.status === 'completed' ? '· Selesai' : '· Dirancang'}
                      </span>
                      {wk.syncedToFit && (
                        <span className="text-xs text-[#0D7A5F] dark:text-[#34C696]">
                          · Disegerak ke Fit
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {WORKOUT_CATEGORY_LABELS[wk.category]} · {INTENSITY_LABELS[wk.intensity]} · {wk.scheduledTime} · {wk.durationMin} min
                    </p>
                    {wk.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">{wk.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-amber-600 dark:text-amber-400 mr-1">
                      -{wk.caloriesBurned} kcal
                    </span>
                    {wk.status === 'planned' && (
                      <button
                        type="button"
                        onClick={() => onCompleteWorkout(wk)}
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#0D7A5F] dark:text-[#34C696] text-xs font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Selesai
                      </button>
                    )}
                    {fitConnected && wk.status === 'completed' && !wk.syncedToFit && (
                      <button
                        type="button"
                        disabled={syncingId === wk.id}
                        onClick={() => handlePush(wk)}
                        title="Hantar ke Google Fit"
                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#192622] disabled:opacity-50"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        {syncingId === wk.id ? '...' : 'Fit'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteWorkout(wk.id)}
                      aria-label={`Padam ${wk.title}`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
