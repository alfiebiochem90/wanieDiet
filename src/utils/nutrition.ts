import type {
  ActivityLevel,
  Gender,
  GoalType,
  MealType,
  WorkoutCategory,
  WorkoutIntensity,
} from '../types.ts';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Kurang aktif (kerja meja)',
  light: 'Ringan (1–3 hari/minggu)',
  moderate: 'Sederhana (3–5 hari/minggu)',
  active: 'Aktif (6–7 hari/minggu)',
  very_active: 'Sangat aktif (atlet / fizikal)',
};

export const GOAL_LABELS: Record<GoalType, string> = {
  lose: 'Turun berat badan',
  maintain: 'Kekalkan berat badan',
  gain: 'Naik berat / otot',
};

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: 'Sarapan',
  lunch: 'Makan Tengah Hari',
  dinner: 'Makan Malam',
  snack: 'Snek Sihat',
};

export const WORKOUT_CATEGORY_LABELS: Record<WorkoutCategory, string> = {
  cardio: 'Kardio',
  strength: 'Kekuatan',
  flexibility: 'Fleksibiliti & Yoga',
  sports: 'Sukan',
  walking: 'Berjalan',
};

export const INTENSITY_LABELS: Record<WorkoutIntensity, string> = {
  low: 'Ringan',
  medium: 'Sederhana',
  high: 'Tinggi',
};

export interface ExercisePreset {
  title: string;
  category: WorkoutCategory;
  met: number;
  defaultDuration: number;
}

export const EXERCISE_PRESETS: ExercisePreset[] = [
  { title: 'Joging Taman', category: 'cardio', met: 8.0, defaultDuration: 30 },
  { title: 'Berjalan Pantas', category: 'walking', met: 4.3, defaultDuration: 40 },
  { title: 'Berbasikal', category: 'cardio', met: 7.5, defaultDuration: 45 },
  { title: 'Berenang', category: 'cardio', met: 7.0, defaultDuration: 30 },
  { title: 'Latihan Beban', category: 'strength', met: 5.0, defaultDuration: 45 },
  { title: 'HIIT / Tabata', category: 'cardio', met: 9.0, defaultDuration: 25 },
  { title: 'Badminton', category: 'sports', met: 6.5, defaultDuration: 60 },
  { title: 'Futsal', category: 'sports', met: 8.0, defaultDuration: 60 },
  { title: 'Yoga / Regangan', category: 'flexibility', met: 3.0, defaultDuration: 30 },
  { title: 'Lompat Tali', category: 'cardio', met: 10.0, defaultDuration: 15 },
];

export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return gender === 'male' ? Math.round(base + 5) : Math.round(base - 161);
}

export function calculateTDEE(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
  activityLevel: ActivityLevel,
): number {
  const bmr = calculateBMR(weightKg, heightCm, age, gender);
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);
}

export function calculateDailyCalorieTarget(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
  activityLevel: ActivityLevel,
  goal: GoalType,
): number {
  const tdee = calculateTDEE(weightKg, heightCm, age, gender, activityLevel);
  if (goal === 'lose') {
    const floor = gender === 'male' ? 1500 : 1200;
    return Math.max(floor, tdee - 500);
  }
  if (goal === 'gain') {
    return tdee + 350;
  }
  return tdee;
}

export function calculateMacroTargets(dailyCalories: number, goal: GoalType) {
  const split =
    goal === 'lose'
      ? { p: 0.3, c: 0.4, f: 0.3 }
      : goal === 'gain'
        ? { p: 0.28, c: 0.47, f: 0.25 }
        : { p: 0.25, c: 0.5, f: 0.25 };

  return {
    protein: Math.round((dailyCalories * split.p) / 4),
    carbs: Math.round((dailyCalories * split.c) / 4),
    fat: Math.round((dailyCalories * split.f) / 9),
    fiber: Math.round(dailyCalories / 70),
  };
}

export function calculateBMI(weightKg: number, heightCm: number) {
  const heightM = heightCm / 100;
  if (heightM <= 0) return { bmi: 0, label: '-' };
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
  let label = 'Normal';
  if (bmi < 18.5) label = 'Kurang berat';
  else if (bmi < 25) label = 'Ideal / Normal';
  else if (bmi < 30) label = 'Berlebihan berat';
  else label = 'Obesiti';
  return { bmi, label };
}

export function estimateCaloriesBurned(
  category: WorkoutCategory,
  intensity: WorkoutIntensity,
  durationMin: number,
  weightKg: number,
  title?: string,
): number {
  const preset = title
    ? EXERCISE_PRESETS.find((p) => p.title.toLowerCase() === title.toLowerCase())
    : undefined;

  let met = preset?.met ?? 5.0;
  if (!preset) {
    if (category === 'cardio') met = 7.5;
    else if (category === 'strength') met = 5.0;
    else if (category === 'sports') met = 6.8;
    else if (category === 'flexibility') met = 3.0;
    else met = 4.0;
  }

  const intensityFactor = intensity === 'low' ? 0.8 : intensity === 'high' ? 1.25 : 1.0;
  const safeWeight = Math.max(30, weightKg || 65);
  return Math.max(10, Math.round(met * intensityFactor * safeWeight * (durationMin / 60)));
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDateOffsetISO(baseISO: string, daysOffset: number): string {
  const d = new Date(`${baseISO}T12:00:00`);
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateShort(dateISO: string): string {
  const d = new Date(`${dateISO}T12:00:00`);
  return d.toLocaleDateString('ms-MY', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatDayLabel(dateISO: string): string {
  const d = new Date(`${dateISO}T12:00:00`);
  return d.toLocaleDateString('ms-MY', {
    weekday: 'short',
    day: 'numeric',
  });
}

export function getLast7Days(endISO: string): string[] {
  return Array.from({ length: 7 }, (_, i) => getDateOffsetISO(endISO, i - 6));
}

export function getWeekStartISO(dateISO: string): string {
  const d = new Date(`${dateISO}T12:00:00`);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
