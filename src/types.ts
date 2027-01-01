export type Gender = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealSource = 'manual' | 'camera' | 'ai_suggestion';
export type WorkoutCategory = 'cardio' | 'strength' | 'flexibility' | 'sports' | 'walking';
export type WorkoutIntensity = 'low' | 'medium' | 'high';
export type WorkoutStatus = 'planned' | 'completed';

export interface UserProfile {
  ownerId: string;
  name: string;
  gender: Gender;
  age: number;
  weightKg: number;
  heightCm: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  dailyCalorieTarget: number;
  reminderEnabled: boolean;
  reminderBreakfast: string;
  reminderLunch: string;
  reminderDinner: string;
  reminderWorkout: string;
  reminderWater: boolean;
  darkMode: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MealEntry {
  id: string;
  ownerId: string;
  date: string;
  mealType: MealType;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  portion: string;
  source: MealSource;
  notes: string;
  createdAt?: unknown;
}

export interface WorkoutEntry {
  id: string;
  ownerId: string;
  date: string;
  title: string;
  category: WorkoutCategory;
  durationMin: number;
  caloriesBurned: number;
  intensity: WorkoutIntensity;
  scheduledTime: string;
  status: WorkoutStatus;
  notes: string;
  syncedToFit: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WeightEntry {
  id: string;
  ownerId: string;
  date: string;
  weightKg: number;
  notes: string;
  createdAt?: unknown;
}

export interface FoodAnalysisResult {
  foodName: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  confidence: 'tinggi' | 'sederhana' | 'rendah';
  balanceRating: 'seimbang' | 'sederhana' | 'perlu_diperbaiki';
  assessment: string;
  tips: string[];
  detectedItems: Array<{ item: string; estimatedCalories: number }>;
}

export interface MealSuggestionItem {
  name: string;
  mealType: MealType;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  whyBalanced: string;
  keyIngredients: string[];
}

export interface GoogleFitSyncData {
  steps: number;
  caloriesExpended: number;
  activeMinutes: number;
  latestWeightKg: number | null;
  syncedAt: string;
}

export type AppTab = 'dashboard' | 'meals' | 'workouts' | 'progress' | 'profile';
