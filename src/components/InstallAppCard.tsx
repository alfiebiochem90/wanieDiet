import { useState } from 'react';
import { Check, Copy, Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function InstallAppCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C19] p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5 text-[#0D7A5F] dark:text-[#34C696]" />
        </div>
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold">
            Pasang di Telefon & Eksport APK
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Pasang WanieyDietss terus ke skrin utama Android atau gunakan pautan aplikasi untuk menjana fail APK.
          </p>
        </div>
      </div>

      {isInstalled ? (
        <p className="text-xs font-medium text-[#0D7A5F] dark:text-[#34C696]">
          Aplikasi sudah dipasang dalam mod aplikasi kendiri.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {isInstallable && (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D7A5F] hover:bg-[#0A644E] text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Pasang Aplikasi</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGuide((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192622]"
          >
            {showGuide ? 'Sembunyikan panduan' : isIOS ? 'Cara pasang iOS / APK' : 'Cara jana fail APK'}
          </button>
        </div>
      )}

      {showGuide && (
        <div className="rounded-lg bg-slate-50 dark:bg-[#0E1714] p-4 space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {isIOS && (
            <div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">iPhone / iPad (Safari)</p>
              <p>Tekan ikon Kongsi (Share), kemudian pilih Tambah ke Skrin Utama.</p>
            </div>
          )}
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">Pasang terus di Android (Chrome)</p>
            <p>Buka menu tiga titik di Chrome, kemudian pilih &ldquo;Pasang aplikasi&rdquo; atau &ldquo;Add to Home screen&rdquo;.</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-slate-800 dark:text-slate-200">Jana fail .APK Android</p>
            <p>
              Salin pautan aplikasi di bawah selepas diterbitkan (Publish), kemudian tampal pada{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200">PWABuilder.com</span>{' '}
              dan pilih pakej Android untuk memuat turun fail APK yang siap dipasang.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <code className="flex-1 truncate font-mono text-[11px] bg-white dark:bg-[#121C19] border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-700 dark:text-slate-300">
                {appUrl}
              </code>
              <button
                type="button"
                onClick={copyUrl}
                className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C19] text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-[#192622]"
              >
                {copied ? <Check className="w-3 h-3 text-[#0D7A5F]" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Disalin' : 'Salin'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
