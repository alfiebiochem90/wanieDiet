import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type { MealEntry, UserProfile, WeightEntry, WorkoutEntry } from '../types.ts';

const clampStr = (val: string, max: number) => val.trim().slice(0, max);
const clampNum = (val: number, min: number, max: number, fallback: number) => {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
};
const sanitizeTime = (t: string, fallback: string) =>
  /^[0-2][0-9]:[0-5][0-9]$/.test(t) ? t : fallback;
const sanitizeDate = (d: string) =>
  /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d)
    ? d
    : new Date().toISOString().slice(0, 10);

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfile(
  uid: string,
  profile: Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const payload = {
    ownerId: uid,
    name: clampStr(profile.name || 'Pengguna', 80) || 'Pengguna',
    gender: profile.gender === 'female' ? 'female' : 'male',
    age: Math.round(clampNum(profile.age, 10, 120, 28)),
    weightKg: Math.round(clampNum(profile.weightKg, 20, 400, 68) * 10) / 10,
    heightCm: Math.round(clampNum(profile.heightCm, 80, 260, 168) * 10) / 10,
    targetWeightKg: Math.round(clampNum(profile.targetWeightKg, 20, 400, 63) * 10) / 10,
    activityLevel: profile.activityLevel,
    goal: profile.goal,
    dailyCalorieTarget: Math.round(clampNum(profile.dailyCalorieTarget, 800, 8000, 1800)),
    reminderEnabled: Boolean(profile.reminderEnabled),
    reminderBreakfast: sanitizeTime(profile.reminderBreakfast, '07:30'),
    reminderLunch: sanitizeTime(profile.reminderLunch, '12:30'),
    reminderDinner: sanitizeTime(profile.reminderDinner, '19:00'),
    reminderWorkout: sanitizeTime(profile.reminderWorkout, '17:30'),
    reminderWater: Boolean(profile.reminderWater),
    darkMode: Boolean(profile.darkMode),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    return payload as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.name !== undefined) clean.name = clampStr(updates.name, 80) || 'Pengguna';
  if (updates.gender !== undefined) clean.gender = updates.gender;
  if (updates.age !== undefined) clean.age = Math.round(clampNum(updates.age, 10, 120, 28));
  if (updates.weightKg !== undefined) clean.weightKg = Math.round(clampNum(updates.weightKg, 20, 400, 68) * 10) / 10;
  if (updates.heightCm !== undefined) clean.heightCm = Math.round(clampNum(updates.heightCm, 80, 260, 168) * 10) / 10;
  if (updates.targetWeightKg !== undefined) clean.targetWeightKg = Math.round(clampNum(updates.targetWeightKg, 20, 400, 63) * 10) / 10;
  if (updates.activityLevel !== undefined) clean.activityLevel = updates.activityLevel;
  if (updates.goal !== undefined) clean.goal = updates.goal;
  if (updates.dailyCalorieTarget !== undefined) {
    clean.dailyCalorieTarget = Math.round(clampNum(updates.dailyCalorieTarget, 800, 8000, 1800));
  }
  if (updates.reminderEnabled !== undefined) clean.reminderEnabled = Boolean(updates.reminderEnabled);
  if (updates.reminderBreakfast !== undefined) clean.reminderBreakfast = sanitizeTime(updates.reminderBreakfast, '07:30');
  if (updates.reminderLunch !== undefined) clean.reminderLunch = sanitizeTime(updates.reminderLunch, '12:30');
  if (updates.reminderDinner !== undefined) clean.reminderDinner = sanitizeTime(updates.reminderDinner, '19:00');
  if (updates.reminderWorkout !== undefined) clean.reminderWorkout = sanitizeTime(updates.reminderWorkout, '17:30');
  if (updates.reminderWater !== undefined) clean.reminderWater = Boolean(updates.reminderWater);
  if (updates.darkMode !== undefined) clean.darkMode = Boolean(updates.darkMode);

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- Meals ----------
export async function fetchMeals(uid: string): Promise<MealEntry[]> {
  const path = `users/${uid}/meals`;
  try {
    const q = query(
      collection(db, 'users', uid, 'meals'),
      where('ownerId', '==', uid),
      orderBy('date', 'desc'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addMeal(
  uid: string,
  entry: Omit<MealEntry, 'id' | 'ownerId' | 'createdAt'>,
): Promise<MealEntry> {
  const id = generateId('meal');
  const path = `users/${uid}/meals/${id}`;
  const payload = {
    ownerId: uid,
    date: sanitizeDate(entry.date),
    mealType: entry.mealType,
    name: clampStr(entry.name, 120) || 'Makanan',
    calories: Math.round(clampNum(entry.calories, 0, 10000, 0)),
    protein: Math.round(clampNum(entry.protein, 0, 500, 0) * 10) / 10,
    carbs: Math.round(clampNum(entry.carbs, 0, 1000, 0) * 10) / 10,
    fat: Math.round(clampNum(entry.fat, 0, 500, 0) * 10) / 10,
    fiber: Math.round(clampNum(entry.fiber, 0, 200, 0) * 10) / 10,
    portion: clampStr(entry.portion || '1 hidangan', 100),
    source: entry.source,
    notes: clampStr(entry.notes || '', 300),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'meals', id), payload);
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeMeal(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/meals/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'meals', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Workouts ----------
export async function fetchWorkouts(uid: string): Promise<WorkoutEntry[]> {
  const path = `users/${uid}/workouts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'workouts'),
      where('ownerId', '==', uid),
      orderBy('date', 'desc'),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkoutEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addWorkout(
  uid: string,
  entry: Omit<WorkoutEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<WorkoutEntry> {
  const id = generateId('wk');
  const path = `users/${uid}/workouts/${id}`;
  const payload = {
    ownerId: uid,
    date: sanitizeDate(entry.date),
    title: clampStr(entry.title, 100) || 'Senaman',
    category: entry.category,
    durationMin: Math.round(clampNum(entry.durationMin, 1, 600, 30)),
    caloriesBurned: Math.round(clampNum(entry.caloriesBurned, 0, 6000, 150)),
    intensity: entry.intensity,
    scheduledTime: sanitizeTime(entry.scheduledTime, '07:30'),
    status: entry.status,
    notes: clampStr(entry.notes || '', 300),
    syncedToFit: Boolean(entry.syncedToFit),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'workouts', id), payload);
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateWorkout(
  uid: string,
  id: string,
  updates: Partial<Omit<WorkoutEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  const path = `users/${uid}/workouts/${id}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.status !== undefined) clean.status = updates.status;
  if (updates.syncedToFit !== undefined) clean.syncedToFit = Boolean(updates.syncedToFit);
  if (updates.title !== undefined) clean.title = clampStr(updates.title, 100);
  if (updates.durationMin !== undefined) clean.durationMin = Math.round(clampNum(updates.durationMin, 1, 600, 30));
  if (updates.caloriesBurned !== undefined) clean.caloriesBurned = Math.round(clampNum(updates.caloriesBurned, 0, 6000, 150));
  if (updates.intensity !== undefined) clean.intensity = updates.intensity;
  if (updates.scheduledTime !== undefined) clean.scheduledTime = sanitizeTime(updates.scheduledTime, '07:30');
  if (updates.notes !== undefined) clean.notes = clampStr(updates.notes, 300);

  try {
    await updateDoc(doc(db, 'users', uid, 'workouts', id), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeWorkout(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/workouts/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workouts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Weights ----------
export async function fetchWeights(uid: string): Promise<WeightEntry[]> {
  const path = `users/${uid}/weights`;
  try {
    const q = query(
      collection(db, 'users', uid, 'weights'),
      where('ownerId', '==', uid),
      orderBy('date', 'asc'),
      limit(120),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WeightEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addWeightEntry(
  uid: string,
  entry: Omit<WeightEntry, 'id' | 'ownerId' | 'createdAt'>,
): Promise<WeightEntry> {
  const id = generateId('wt');
  const path = `users/${uid}/weights/${id}`;
  const payload = {
    ownerId: uid,
    date: sanitizeDate(entry.date),
    weightKg: Math.round(clampNum(entry.weightKg, 20, 400, 65) * 10) / 10,
    notes: clampStr(entry.notes || '', 200),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'weights', id), payload);
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeWeightEntry(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/weights/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'weights', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
