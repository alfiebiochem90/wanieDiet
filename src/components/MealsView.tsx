import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import type {
  FoodAnalysisResult,
  MealEntry,
  MealSuggestionItem,
  MealType,
  UserProfile,
} from '../types.ts';
import {
  MEAL_TYPE_LABELS,
  formatDateShort,
  getTodayISO,
} from '../utils/nutrition.ts';

interface MealsViewProps {
  profile: UserProfile;
  meals: MealEntry[];
  initialSubTab?: 'log' | 'camera' | 'suggest';
  onAddMeal: (entry: Omit<MealEntry, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onDeleteMeal: (id: string) => Promise<void>;
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function MealsView({
  profile,
  meals,
  initialSubTab = 'log',
  onAddMeal,
  onDeleteMeal,
}: MealsViewProps) {
  const [subTab, setSubTab] = useState<'log' | 'camera' | 'suggest'>(initialSubTab);
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [feedback, setFeedback] = useState<string | null>(null);

  // Manual log form
  const [name, setName] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [portion, setPortion] = useState('1 hidangan');
  const [calories, setCalories] = useState(400);
  const [protein, setProtein] = useState(20);
  const [carbs, setCarbs] = useState(45);
  const [fat, setFat] = useState(12);
  const [fiber, setFiber] = useState(5);
  const [notes, setNotes] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  // Camera Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('image/jpeg');
  const [scanNote, setScanNote] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<FoodAnalysisResult | null>(null);
  const [scanMealType, setScanMealType] = useState<MealType>('lunch');
  const [savingScan, setSavingScan] = useState(false);

  // Suggestions state
  const [focusMeal, setFocusMeal] = useState<MealType | 'all'>('all');
  const [preferences, setPreferences] = useState('');
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestSummary, setSuggestSummary] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<MealSuggestionItem[]>([]);
  const [addedNames, setAddedNames] = useState<Set<string>>(new Set());

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (subTab !== 'camera') stopCamera();
    return () => stopCamera();
  }, [subTab]);

  const dayMeals = meals.filter((m) => m.date === selectedDate);
  const dayCalories = dayMeals.reduce((s, m) => s + m.calories, 0);
  const remainingCalories = Math.max(150, profile.dailyCalorieTarget - dayCalories);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingManual(true);
    setFeedback(null);
    try {
      await onAddMeal({
        date: selectedDate,
        mealType,
        name: name.trim(),
        portion: portion.trim() || '1 hidangan',
        calories: Math.max(0, Math.round(calories)),
        protein: Math.max(0, protein),
        carbs: Math.max(0, carbs),
        fat: Math.max(0, fat),
        fiber: Math.max(0, fiber),
        source: 'manual',
        notes: notes.trim(),
      });
      setName('');
      setNotes('');
      setFeedback('Makanan berjaya ditambah ke rekod harian.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menambah makanan.');
    } finally {
      setSavingManual(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setAnalysisError(null);
    setAnalysis(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Kamera tidak disokong pada pelayar ini. Sila muat naik gambar makanan.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setPreviewDataUrl(null);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);
    } catch {
      setCameraError(
        'Akses kamera tidak dibenarkan atau tiada kamera dikesan. Anda masih boleh memuat naik foto makanan.',
      );
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    const maxW = 1024;
    const scale = Math.min(1, maxW / (video.videoWidth || maxW));
    canvas.width = Math.round((video.videoWidth || 640) * scale);
    canvas.height = Math.round((video.videoHeight || 480) * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPreviewDataUrl(dataUrl);
    setPreviewMime('image/jpeg');
    stopCamera();
    setAnalysis(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setAnalysis(null);
    setAnalysisError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        setPreviewMime(file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const analyzePhoto = async () => {
    if (!previewDataUrl) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysis(null);
    try {
      const resp = await fetch('/api/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewDataUrl,
          mimeType: previewMime,
          note: scanNote,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal menilai kalori makanan.');
      }
      setAnalysis(data as FoodAnalysisResult);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Ralat analisis imej.');
    } finally {
      setAnalyzing(false);
    }
  };

  const saveScannedMeal = async () => {
    if (!analysis) return;
    setSavingScan(true);
    setFeedback(null);
    try {
      await onAddMeal({
        date: selectedDate,
        mealType: scanMealType,
        name: analysis.foodName,
        portion: analysis.portion,
        calories: Math.max(0, Math.round(analysis.calories)),
        protein: Math.max(0, analysis.protein),
        carbs: Math.max(0, analysis.carbs),
        fat: Math.max(0, analysis.fat),
        fiber: Math.max(0, analysis.fiber),
        source: 'camera',
        notes: analysis.assessment.slice(0, 280),
      });
      setFeedback(`"${analysis.foodName}" berjaya disimpan ke rekod hari ini.`);
      setAnalysis(null);
      setPreviewDataUrl(null);
      setScanNote('');
      setSubTab('log');
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Gagal menyimpan hasil imbasan.');
    } finally {
      setSavingScan(false);
    }
  };

  const fetchSuggestions = async () => {
    setLoadingSuggest(true);
    setSuggestError(null);
    setAddedNames(new Set());
    try {
      const resp = await fetch('/api/recommend-meals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          remainingCalories,
          dailyTarget: profile.dailyCalorieTarget,
          goal: profile.goal,
          mealFocus: focusMeal,
          preferences,
          recentMeals: dayMeals.map((m) => m.name),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gagal mendapatkan cadangan makanan.');
      }
      setSuggestSummary(data.summary || null);
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Ralat pelayan.');
    } finally {
      setLoadingSuggest(false);
    }
  };

  const addSuggestionToLog = async (item: MealSuggestionItem) => {
    await onAddMeal({
      date: selectedDate,
      mealType: item.mealType,
      name: item.name,
      portion: item.portion,
      calories: Math.round(item.calories),
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      fiber: item.fiber,
      source: 'ai_suggestion',
      notes: item.whyBalanced.slice(0, 280),
    });
    setAddedNames((prev) => new Set(prev).add(item.name));
    setFeedback(`"${item.name}" ditambah ke rekod ${formatDateShort(selectedDate)}.`);
  };

  const balanceLabel = (rating: FoodAnalysisResult['balanceRating']) => {
    if (rating === 'seimbang') return 'Gizi seimbang';
    if (rating === 'sederhana') return 'Sederhana seimbang';
    return 'Perlu diperbaiki';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Kalori & Makanan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {formatDateShort(selectedDate)} · {dayCalories.toLocaleString('ms-MY')} /{' '}
            {profile.dailyCalorieTarget.toLocaleString('ms-MY')} kcal diambil
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Pilih tarikh rekod makanan"
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C19] text-xs font-mono"
          />
        </div>
      </div>

      {/* Sub-navigation segmented control */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#121C19] border border-transparent dark:border-slate-800">
        {[
          { id: 'log', label: 'Rekod Harian', icon: Utensils },
          { id: 'camera', label: 'Imbas Kamera', icon: Camera },
          { id: 'suggest', label: 'Gizi Seimbang', icon: RefreshCw },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as 'log' | 'camera' | 'suggest')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#1D2D27] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <p
          role="status"
          className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-lg px-4 py-2.5"
        >
          {feedback}
        </p>
      )}

      {/* SUBTAB 1: DAILY LOG */}
      {subTab === 'log' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleManualSubmit}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold">Tambah Makanan Manual</h2>
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Makanan
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  required
                  placeholder="Contoh: Nasi ayam kukus & sayur"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Waktu Makan
                  </label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                  >
                    {MEAL_ORDER.map((m) => (
                      <option key={m} value={m}>
                        {MEAL_TYPE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Saiz Hidangan
                  </label>
                  <input
                    type="text"
                    value={portion}
                    onChange={(e) => setPortion(e.target.value)}
                    maxLength={100}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kalori (kcal)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value))}
                  required
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Protein (g)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={protein}
                    onChange={(e) => setProtein(Number(e.target.value))}
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Karbo (g)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={carbs}
                    onChange={(e) => setCarbs(Number(e.target.value))}
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Lemak (g)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={fat}
                    onChange={(e) => setFat(Number(e.target.value))}
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Serat (g)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={fiber}
                    onChange={(e) => setFiber(Number(e.target.value))}
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-xs font-mono tabular-nums"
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
                  maxLength={300}
                  placeholder="Contoh: Kurang minyak, tanpa kuah manis"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingManual}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{savingManual ? 'Menyimpan...' : 'Simpan Makanan'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {MEAL_ORDER.map((type) => {
              const items = dayMeals.filter((m) => m.mealType === type);
              const groupCal = items.reduce((s, m) => s + m.calories, 0);
              return (
                <div
                  key={type}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 className="font-display text-sm font-semibold">{MEAL_TYPE_LABELS[type]}</h3>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {groupCal} kcal
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
                      Belum ada rekod untuk {MEAL_TYPE_LABELS[type].toLowerCase()}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((item) => (
                        <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-medium">{item.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              {item.portion} · P {item.protein}g · K {item.carbs}g · L {item.fat}g · S {item.fiber}g
                            </p>
                            {item.source === 'camera' && (
                              <p className="text-[11px] text-[#0D7A5F] dark:text-[#34C696]">
                                Dinilai melalui kamera
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono tabular-nums text-sm font-semibold">
                              {item.calories} kcal
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteMeal(item.id)}
                              aria-label={`Padam ${item.name}`}
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 2: CAMERA CALORIE SCANNER */}
      {subTab === 'camera' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold">Imbas Kalori Makanan</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Halakan kamera ke pinggan makanan atau muat naik gambar jelas untuk anggaran kalori dan nutrisi.
              </p>
            </div>

            <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B1210] flex items-center justify-center">
              {cameraActive ? (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt="Pratonton makanan untuk dianalisis"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="relative w-full h-full">
                  <img
                    src="/src/assets/images/meal_camera_sample_1798823837269.jpg"
                    alt="Contoh foto hidangan sihat untuk imbasan kalori"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-55"
                  />
                  <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center p-4 text-center text-white space-y-1">
                    <Camera className="w-8 h-8" />
                    <p className="text-sm font-medium">Sedia untuk mengambil gambar makanan</p>
                    <p className="text-xs text-white/80">Tekan Buka Kamera atau Muat Naik Foto</p>
                  </div>
                </div>
              )}
              {(previewDataUrl || cameraActive) && (
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setPreviewDataUrl(null);
                    setAnalysis(null);
                  }}
                  aria-label="Tutup kamera atau padam pratonton"
                  className="absolute top-3 right-3 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-xs font-semibold transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  Buka Kamera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={captureFrame}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-xs font-semibold transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  Ambil Foto
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#192622]"
              >
                <ImagePlus className="w-4 h-4" />
                Muat Naik Foto
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {cameraError && (
              <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">
                {cameraError}
              </p>
            )}

            {previewDataUrl && (
              <div className="pt-2 space-y-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nota Tambahan (pilihan)
                  </label>
                  <input
                    type="text"
                    value={scanNote}
                    onChange={(e) => setScanNote(e.target.value)}
                    maxLength={200}
                    placeholder="Contoh: 1 cawan nasi, ayam tanpa kulit, kurang minyak"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={analyzePhoto}
                  disabled={analyzing}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  {analyzing && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{analyzing ? 'Menganalisis makanan...' : 'Nilai Kalori Sekarang'}</span>
                </button>
              </div>
            )}

            {analysisError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {analysisError}
              </p>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-5">
            <h2 className="font-display text-base font-semibold">Keputusan Analisis Nutrisi</h2>
            {!analysis ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Ambil atau muat naik gambar hidangan untuk melihat anggaran kalori, makronutrien,
                  dan nasihat gizi seimbang.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {balanceLabel(analysis.balanceRating)} · Keyakinan {analysis.confidence}
                    </p>
                    <h3 className="font-display text-xl font-bold">{analysis.foodName}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{analysis.portion}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono tabular-nums text-3xl font-semibold text-[#0D7A5F] dark:text-[#34C696]">
                      {analysis.calories}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">anggaran kcal</p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 text-center">
                  {[
                    { l: 'Protein', v: `${analysis.protein}g` },
                    { l: 'Karbo', v: `${analysis.carbs}g` },
                    { l: 'Lemak', v: `${analysis.fat}g` },
                    { l: 'Serat', v: `${analysis.fiber}g` },
                  ].map((m) => (
                    <div key={m.l} className="rounded-lg bg-slate-50 dark:bg-[#0E1714] p-3">
                      <p className="font-mono tabular-nums text-sm font-semibold">{m.v}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.l}</p>
                    </div>
                  ))}
                </div>

                {analysis.detectedItems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Komponen Dikesan
                    </p>
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {analysis.detectedItems.map((it, idx) => (
                        <li key={idx} className="py-2 flex justify-between gap-2">
                          <span className="text-slate-700 dark:text-slate-300">{it.item}</span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {it.estimatedCalories} kcal
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Penilaian Gizi
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {analysis.assessment}
                  </p>
                </div>

                {analysis.tips.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {analysis.tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                )}

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
                  <select
                    value={scanMealType}
                    onChange={(e) => setScanMealType(e.target.value as MealType)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
                  >
                    {MEAL_ORDER.map((m) => (
                      <option key={m} value={m}>
                        {MEAL_TYPE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingScan}
                    onClick={saveScannedMeal}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-semibold disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{savingScan ? 'Menyimpan...' : 'Simpan ke Rekod Harian'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: BALANCED MEAL SUGGESTIONS */}
      {subTab === 'suggest' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold">
                  Cadangan Menu Gizi Seimbang
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Disesuaikan dengan baki kalori hari ini (~{remainingCalories} kcal) dan matlamat diet anda.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <select
                value={focusMeal}
                onChange={(e) => setFocusMeal(e.target.value as MealType | 'all')}
                className="sm:col-span-3 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
              >
                <option value="all">Semua waktu makan</option>
                {MEAL_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {MEAL_TYPE_LABELS[m]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                maxLength={200}
                placeholder="Keutamaan / pantang (cth: tinggi protein, tiada makanan laut, pedas ringan)"
                className="sm:col-span-6 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1714] text-sm"
              />
              <button
                type="button"
                disabled={loadingSuggest}
                onClick={fetchSuggestions}
                className="sm:col-span-3 h-10 inline-flex items-center justify-center gap-2 px-4 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {loadingSuggest ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>{loadingSuggest ? 'Menjana...' : 'Jana Cadangan'}</span>
              </button>
            </div>

            {suggestError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {suggestError}
              </p>
            )}
          </div>

          {suggestSummary && (
            <p className="text-sm text-slate-600 dark:text-slate-300">{suggestSummary}</p>
          )}

          {suggestions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-14 px-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Belum ada cadangan dijana
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tekan &ldquo;Jana Cadangan&rdquo; untuk mendapatkan 4 pilihan menu tempatan seimbang.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {suggestions.map((item, idx) => {
                const isAdded = addedNames.has(item.name);
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {MEAL_TYPE_LABELS[item.mealType]} · {item.portion}
                          </p>
                          <h3 className="font-display text-lg font-semibold leading-snug">
                            {item.name}
                          </h3>
                        </div>
                        <span className="font-mono tabular-nums text-base font-semibold text-[#0D7A5F] dark:text-[#34C696] whitespace-nowrap shrink-0">
                          {item.calories} kcal
                        </span>
                      </div>

                      <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        Protein {item.protein}g · Karbo {item.carbs}g · Lemak {item.fat}g · Serat {item.fiber}g
                      </p>

                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.whyBalanced}
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Bahan utama: {item.keyIngredients.join(', ')}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isAdded}
                      onClick={() => addSuggestionToLog(item)}
                      className={`self-start inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        isAdded
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#0D7A5F] dark:text-[#34C696]'
                          : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                      }`}
                    >
                      {isAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{isAdded ? 'Ditambah ke rekod' : 'Tambah ke rekod hari ini'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
