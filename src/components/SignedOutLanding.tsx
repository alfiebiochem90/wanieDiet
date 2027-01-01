import { useState } from 'react';
import { Camera, LineChart, Moon, Sun, Activity } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => Promise<void>;
  isSigningIn: boolean;
  notice: string | null;
  darkMode: boolean;
  onToggleDark: () => void;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
  darkMode,
  onToggleDark,
}: SignedOutLandingProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#0B1210] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          WanieyDietss
        </span>
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={darkMode ? 'Tukar ke mod cerah' : 'Tukar ke mod gelap'}
          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192622] transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-16 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch w-full">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696] tracking-wide">
                Penjejak Diet & Kecergasan Harian
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Urus kalori harian dan senaman dalam satu tempat.
              </h1>
              <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                Log makanan harian, imbas hidangan terus dengan kamera untuk anggaran kalori,
                dapatkan cadangan gizi seimbang, pantau graf berat badan mingguan, serta
                segerakkan aktiviti anda dengan Google Fit.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button whitespace-nowrap shrink-0"
              >
                <svg
                  width="18"
                  height="18"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{isSigningIn ? 'Menyambung...' : 'Log masuk dengan Google'}</span>
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Data disimpan peribadi dalam akaun anda
              </span>
            </div>

            {notice && (
              <p
                role="alert"
                className="text-sm text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg px-4 py-3"
              >
                {notice}
              </p>
            )}

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Camera className="w-4 h-4 text-[#0D7A5F] dark:text-[#34C696]" />
                  <span>Imbasan Kamera</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Anggar kalori, protein, karbohidrat dan serat daripada foto hidangan.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Activity className="w-4 h-4 text-[#0D7A5F] dark:text-[#34C696]" />
                  <span>Jadual Senaman</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Kira kalori terbakar mengikut jenis aktiviti dan segerak ke Google Fit.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <LineChart className="w-4 h-4 text-[#0D7A5F] dark:text-[#34C696]" />
                  <span>Graf Mingguan</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Jejak kemajuan berat badan, BMI dan baki sasaran harian.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] min-h-[320px] lg:min-h-[440px]">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/auth_welcome_banner_1798823836666.jpg"
                  alt="Bahan makanan segar seimbang untuk perancangan diet harian"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-[#12241e] dark:to-[#0d1613]">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Pemakanan seimbang · Aktiviti konsisten
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
