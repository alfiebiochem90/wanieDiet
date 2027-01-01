import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import type { UserProfile } from '../types.ts';

interface ReminderBannerProps {
  profile: UserProfile;
}

export function ReminderBanner({ profile }: ReminderBannerProps) {
  const [activeAlert, setActiveAlert] = useState<{ title: string; body: string } | null>(null);
  const firedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!profile.reminderEnabled) return;

    const checkReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;
      const dayKey = now.toISOString().slice(0, 10);

      const schedule = [
        {
          id: 'breakfast',
          time: profile.reminderBreakfast,
          title: 'Masa Sarapan',
          body: 'Jangan lupa mulakan hari dengan sarapan berkhasiat dan catat kalori anda.',
        },
        {
          id: 'lunch',
          time: profile.reminderLunch,
          title: 'Masa Makan Tengah Hari',
          body: 'Amalkan konsep Suku-Suku Separuh dan rekod hidangan tengah hari.',
        },
        {
          id: 'workout',
          time: profile.reminderWorkout,
          title: 'Jadual Senaman',
          body: 'Sudah tiba masa untuk sesi senaman harian anda. Teruskan momentum!',
        },
        {
          id: 'dinner',
          time: profile.reminderDinner,
          title: 'Masa Makan Malam',
          body: 'Pilih hidangan ringan dan seimbang serta semak baki kalori hari ini.',
        },
      ];

      for (const item of schedule) {
        const key = `${dayKey}-${item.id}-${item.time}`;
        if (item.time === currentTime && !firedRef.current.has(key)) {
          firedRef.current.add(key);
          setActiveAlert({ title: item.title, body: item.body });
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(item.title, { body: item.body });
          }
          return;
        }
      }

      if (profile.reminderWater && mm === '00' && now.getHours() >= 8 && now.getHours() <= 20 && now.getHours() % 2 === 0) {
        const waterKey = `${dayKey}-water-${hh}`;
        if (!firedRef.current.has(waterKey)) {
          firedRef.current.add(waterKey);
          setActiveAlert({
            title: 'Peringatan Minum Air',
            body: 'Ambil segelas air kosong sekarang untuk kekal hidrat sepanjang hari.',
          });
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('Peringatan Minum Air', {
              body: 'Ambil segelas air kosong sekarang untuk kekal hidrat.',
            });
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [
    profile.reminderEnabled,
    profile.reminderBreakfast,
    profile.reminderLunch,
    profile.reminderDinner,
    profile.reminderWorkout,
    profile.reminderWater,
  ]);

  if (!activeAlert) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-[#13211D] shadow-lg p-4 flex items-start gap-3"
    >
      <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
        <Bell className="w-4 h-4 text-[#0D7A5F] dark:text-[#34C696]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{activeAlert.title}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{activeAlert.body}</p>
      </div>
      <button
        type="button"
        onClick={() => setActiveAlert(null)}
        aria-label="Tutup peringatan"
        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
